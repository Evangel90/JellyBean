// Plain (non-x402) transactions: memo transfers from platform accounts and data-only audit records.
import { AccountAddress, CcdAmount, TransactionExpiry } from '@concordium/web-sdk';
import { Transaction } from '@concordium/web-sdk/transactions';
import { chainBalanceOf, client } from './chain.ts';
import { refuseRealSend, simLedger } from './sim.ts';
import { encodeMemo, type JellyMemo } from './memo.ts';
import type { Account } from './wallet.ts';

// The builder's staged types do not expose `build` after `addMetadata`, so the builder is typed loosely here.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function send(sender: Account, initial: any) {
  refuseRealSend('a transfer');
  const { nonce } = await client.getNextAccountNonce(sender.accountAddress);
  const tx = initial
    .addMetadata({ sender: sender.accountAddress, nonce, expiry: TransactionExpiry.futureMinutes(5) })
    .build();
  const signed = await Transaction.signAndFinalize(tx as Transaction.Signable, sender.signer);
  const hash = await client.sendTransaction(signed);
  const outcome = await client.waitForTransactionFinalization(hash);
  const summary = outcome.summary as { type: string; transactionType?: string; rejectReason?: unknown };
  if (summary.type === 'accountTransaction' && summary.transactionType === 'failed') {
    throw new Error(`Transaction rejected: ${JSON.stringify(summary.rejectReason)}`);
  }
  return hash.toString();
}

/** CCD transfer with a JellyBean memo, fee paid by the sender. Used for allowances and rewards. */
export function transferWithMemo(sender: Account, to: string, microCcd: bigint, memo: JellyMemo): Promise<string> {
  const sim = simLedger();
  if (sim) return sim.transfer(sender.address, to, microCcd, memo, chainBalanceOf);
  return send(
    sender,
    Transaction.transfer(
      { toAddress: AccountAddress.fromBase58(to), amount: CcdAmount.fromMicroCcd(microCcd) },
      encodeMemo(memo),
    ),
  );
}

/**
 * Refusal record: a zero-amount memo transfer to the agent's own account, so the agent's history holds
 * its refusals next to its payments. Concordium accepts zero-amount transfers (checked on testnet).
 */
export function writeRefusalRecord(sender: Account, agentAddress: string, memo: JellyMemo): Promise<string> {
  return transferWithMemo(sender, agentAddress, 0n, memo);
}

/** Data-only record on chain. Refusals used this before they moved to the agent's account; kept for agents with no wallet. */
export function writeAuditRecord(sender: Account, memo: JellyMemo): Promise<string> {
  const sim = simLedger();
  if (sim) return sim.transfer(sender.address, sender.address, 0n, memo, chainBalanceOf);
  return send(sender, Transaction.registerData({ data: encodeMemo(memo) }));
}
