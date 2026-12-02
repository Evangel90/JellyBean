// The parent's view of what an agent did, rebuilt from chain data alone.
// Payments, allowances and rewards are memo transfers on the agent's account.
// Refusals are data-only records written by the sponsor account.
import { WALLET_PROXY, explorerTx } from './chain.ts';
import { decodeMemo, type JellyMemo, type MemoType } from './memo.ts';

export interface TimelineEvent {
  type: MemoType;
  time: string;
  /** Signed change to the agent's balance in microCCD. Zero for refusals. */
  amountMicroCcd: string;
  itemId?: string;
  reason?: string;
  counterparty?: string;
  transaction: string;
  explorerUrl: string;
}

interface ProxyTx {
  id: number;
  blockTime: number;
  transactionHash: string;
  details: {
    type: string;
    outcome: string;
    memo?: string;
    registeredData?: string;
    transferAmount?: string;
    transferSource?: string;
    transferDestination?: string;
  };
}

async function accountTransactions(address: string, maxPages = 10): Promise<ProxyTx[]> {
  const all: ProxyTx[] = [];
  let from: number | undefined;
  for (let page = 0; page < maxPages; page++) {
    const url = `${WALLET_PROXY}/v1/accTransactions/${address}?limit=100&order=descending${from ? `&from=${from}` : ''}`;
    const res = (await (await fetch(url)).json()) as { transactions: ProxyTx[] };
    all.push(...res.transactions);
    if (res.transactions.length < 100) break;
    from = res.transactions[res.transactions.length - 1].id;
  }
  return all;
}

function toEvent(tx: ProxyTx, memo: JellyMemo, agentAddress: string): TimelineEvent {
  const outgoing = tx.details.transferSource === agentAddress;
  const amount = tx.details.transferAmount ?? '0';
  return {
    type: memo.t,
    time: new Date(tx.blockTime * 1000).toISOString(),
    amountMicroCcd: memo.t === 'refused' ? '0' : outgoing ? `-${amount}` : amount,
    itemId: memo.i,
    reason: memo.r,
    counterparty: memo.t === 'refused' ? undefined : outgoing ? tx.details.transferDestination : tx.details.transferSource,
    transaction: tx.transactionHash,
    explorerUrl: explorerTx(tx.transactionHash),
  };
}

/** Everything recorded on chain for one agent, newest first. */
export async function agentTimeline(opts: { tokenId: string; agentAddress: string; auditAddress: string }): Promise<TimelineEvent[]> {
  const [own, audit] = await Promise.all([accountTransactions(opts.agentAddress), accountTransactions(opts.auditAddress)]);
  const events: TimelineEvent[] = [];
  for (const tx of own) {
    if (tx.details.outcome !== 'success' || !tx.details.memo) continue;
    const memo = decodeMemo(tx.details.memo);
    if (memo && memo.a === opts.tokenId) events.push(toEvent(tx, memo, opts.agentAddress));
  }
  for (const tx of audit) {
    if (tx.details.outcome !== 'success' || tx.details.type !== 'registerData') continue;
    const hex = tx.details.registeredData ?? tx.details.memo;
    const memo = typeof hex === 'string' ? decodeMemo(hex) : undefined;
    if (memo && memo.t === 'refused' && memo.a === opts.tokenId) events.push(toEvent(tx, memo, opts.agentAddress));
  }
  return events.sort((a, b) => b.time.localeCompare(a.time));
}
