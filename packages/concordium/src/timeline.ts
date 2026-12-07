// The parent's view of what an agent did, rebuilt from chain data alone.
// Everything is a memo transfer on the agent's own account: payments, allowances, rewards, and
// refusals (zero-amount transfers from the audit account, carrying the refusing merchant's address).
import { WALLET_PROXY, explorerTx, getJson } from './chain.ts';
import { decodeMemo, type JellyMemo, type MemoType } from './memo.ts';
import { simLedger } from './sim.ts';

export interface TimelineEvent {
  type: MemoType;
  time: string;
  /** Signed change to the agent's balance in microCCD. Zero for refusals. */
  amountMicroCcd: string;
  itemId?: string;
  reason?: string;
  /** The other account: who was paid or who paid. For refusals, the merchant that refused (absent on legacy records). */
  counterparty?: string;
  transaction: string;
  explorerUrl: string;
  /** Set when the payment itself was made on another chain; this record on Concordium only points to it. */
  external?: { network: string; transaction: string; amount?: string };
  /** True for a transaction simulated in a demo sandbox: it was never sent. */
  simulated?: boolean;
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

async function accountTransactions(
  address: string,
  opts: { maxPages?: number; order?: 'ascending' | 'descending'; untilSeconds?: number } = {},
): Promise<ProxyTx[]> {
  const { maxPages = 10, order = 'descending', untilSeconds } = opts;
  const all: ProxyTx[] = [];
  let from: number | undefined;
  for (let page = 0; page < maxPages; page++) {
    const url = `${WALLET_PROXY}/v1/accTransactions/${address}?limit=100&order=${order}${from ? `&from=${from}` : ''}`;
    const res = await getJson<{ transactions: ProxyTx[] }>(url);
    for (const tx of res.transactions) {
      if (untilSeconds != null && tx.blockTime > untilSeconds) return all;
      all.push(tx);
    }
    if (res.transactions.length < 100) break;
    from = res.transactions[res.transactions.length - 1].id;
  }
  return all;
}

function toEvent(tx: ProxyTx, memo: JellyMemo, agentAddress: string): TimelineEvent {
  const refused = memo.t === 'refused';
  const outgoing = tx.details.transferSource === agentAddress;
  const amount = tx.details.transferAmount ?? '0';
  return {
    type: memo.t,
    time: new Date(tx.blockTime * 1000).toISOString(),
    amountMicroCcd: refused ? '0' : outgoing ? `-${amount}` : amount,
    itemId: memo.i,
    reason: memo.r,
    counterparty: refused ? memo.m : outgoing ? tx.details.transferDestination : tx.details.transferSource,
    transaction: tx.transactionHash,
    explorerUrl: explorerTx(tx.transactionHash),
    ...(memo.x && memo.n ? { external: { network: memo.n, transaction: memo.x, amount: memo.u } } : {}),
  };
}

// LEGACY FALLBACK. Before refusals moved to the agent's account they were data-only (registerData)
// records on the audit account, with no merchant address. Only that account's early history is read,
// oldest first, stopping at this date, so the cost does not grow with the audit account's activity.
// Delete this once no agent with pre-cutoff refusals (agent 1628 has 4) needs to show them.
const LEGACY_REFUSALS_UNTIL_SECONDS = Date.parse('2026-12-04T00:00:00Z') / 1000;

async function legacyRefusals(tokenId: string, agentAddress: string, auditAddress: string): Promise<TimelineEvent[]> {
  const txs = await accountTransactions(auditAddress, { order: 'ascending', untilSeconds: LEGACY_REFUSALS_UNTIL_SECONDS });
  const events: TimelineEvent[] = [];
  for (const tx of txs) {
    if (tx.details.outcome !== 'success' || tx.details.type !== 'registerData') continue;
    const hex = tx.details.registeredData ?? tx.details.memo;
    const memo = typeof hex === 'string' ? decodeMemo(hex) : undefined;
    if (memo && memo.t === 'refused' && memo.a === tokenId) events.push(toEvent(tx, memo, agentAddress));
  }
  return events;
}

/**
 * Everything recorded on chain for one agent, newest first, read from the agent's own account.
 * `auditAddress` is the account that writes refusal records: a refusal memo from anyone else is ignored,
 * since anyone can send a transfer to the agent.
 */
export async function agentTimeline(opts: { tokenId: string; agentAddress: string; auditAddress: string }): Promise<TimelineEvent[]> {
  // In a demo sandbox: the chain's history (none for an agent made in the sandbox) plus what was simulated there.
  const sim = simLedger();
  const onChain = !sim?.isSimAccount(opts.agentAddress);
  const [own, legacy] = await Promise.all([
    onChain ? accountTransactions(opts.agentAddress) : Promise.resolve([] as ProxyTx[]),
    onChain ? legacyRefusals(opts.tokenId, opts.agentAddress, opts.auditAddress).catch(() => [] as TimelineEvent[]) : Promise.resolve([] as TimelineEvent[]),
  ]);
  const events: TimelineEvent[] = [...legacy];
  for (const t of sim?.transfersOf(opts.agentAddress) ?? []) {
    const memo = t.memo;
    if (!memo || memo.a !== opts.tokenId) continue;
    if (memo.t === 'refused' && t.from !== opts.auditAddress) continue;
    if (memo.x && t.from !== opts.auditAddress) continue;
    const tx: ProxyTx = {
      id: 0,
      blockTime: Date.parse(t.time) / 1000,
      transactionHash: t.hash,
      details: { type: 'transferWithMemo', outcome: 'success', transferAmount: t.amountMicroCcd, transferSource: t.from, transferDestination: t.to },
    };
    events.push({ ...toEvent(tx, memo, opts.agentAddress), simulated: true });
  }
  for (const tx of own) {
    if (tx.details.outcome !== 'success' || !tx.details.memo) continue;
    const memo = decodeMemo(tx.details.memo);
    if (!memo || memo.a !== opts.tokenId) continue;
    if (memo.t === 'refused' && tx.details.transferSource !== opts.auditAddress) continue;
    // A purchase made on another chain is vouched for by the audit account that settled it, and no one else.
    if (memo.x && tx.details.transferSource !== opts.auditAddress) continue;
    events.push(toEvent(tx, memo, opts.agentAddress));
  }
  return events.sort((a, b) => b.time.localeCompare(a.time));
}
