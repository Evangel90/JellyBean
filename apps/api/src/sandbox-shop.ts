// Purchases inside a demo sandbox.
//
// Outside a sandbox the agent reaches a shop over HTTP and the shop's guard decides. A sandbox cannot do
// that: the shop's guard reads the real registry (not the sandbox's rules), and a refusal there writes a
// real record on chain. So here the API runs the same guard (`checkAgent` from @jellybean/guard) on the
// sandbox's view of the agent, and applies the outcome to the sandbox's ledger: the payment for a sale,
// a zero-amount refusal record from the audit account for a refusal. Same answers as the real buyers.
import type { BuyResult } from '@jellybean/concordium';
import { account, balanceOf, simLedger, simulatedProofAllowed, transferWithMemo, type Account, type JellyMemo } from '@jellybean/concordium';
import { EVM_PAY, evmKeyOf, usdcBalanceOf, type EvmBuyResult } from '@jellybean/evm';
import { checkAgent, type RefusalReason } from '@jellybean/guard';
import { recordFamilyOrder } from './familyshop.ts';
import { currentFamily } from './family-context.ts';

interface Wanted {
  shop: 'outside' | 'family';
  item: { id: string; name: string; priceMicroCcd: string; minAge: number | null };
  tokenId: string;
  badge: string;
  agent: Account;
  merchantUrl: string;
}

/** The rules every shop on this server applies (the same environment switches as the shops themselves). */
const guardRules = () => ({
  requireAdultProof: process.env.REQUIRE_ADULT_PROOF === '1',
  allowSimulatedProof: simulatedProofAllowed(),
});

/** The account that receives payment, and whose address a refusal record carries. */
const merchantOf = (shop: Wanted['shop']) => account(shop === 'family' ? 'merchantFamily' : 'merchantOutside').address;

async function decide(want: Wanted) {
  return checkAgent(
    want.badge,
    { id: want.item.id, name: want.item.name, priceMicroCcd: BigInt(want.item.priceMicroCcd), ...(want.item.minAge != null ? { minAge: want.item.minAge } : {}) },
    { payTo: merchantOf(want.shop), facilitatorUrl: '', ...guardRules() },
  );
}

/** A refusal recorded as the shops record theirs: a zero-amount memo transfer from the audit account to the agent. */
async function recordRefusal(want: Wanted, reason: RefusalReason | string): Promise<string | undefined> {
  const memo: JellyMemo = { v: 1, t: 'refused', a: want.tokenId, i: want.item.id, r: reason, m: merchantOf(want.shop) };
  return transferWithMemo(account('sponsor'), want.agent.address, 0n, memo).catch((err) => {
    console.error('sandbox: the refusal record could not be written:', (err as Error).message);
    return undefined;
  });
}

const notInSandbox = () => {
  if (!simLedger()) throw new Error('sandbox-shop is only for demo sandboxes');
};

/** A purchase in CCD, simulated. */
export async function simulatedBuy(want: Wanted): Promise<BuyResult> {
  notInSandbox();
  const decision = await decide(want);
  if (!decision.ok) return { outcome: 'refused', reason: decision.reason, detail: decision.detail, auditTransaction: await recordRefusal(want, decision.reason) };
  const price = BigInt(want.item.priceMicroCcd);
  if ((await balanceOf(want.agent.address)) < price) {
    const detail = 'The agent’s jar does not have enough CCD for this. Top it up from the family jar first.';
    return { outcome: 'refused', reason: 'settlement_failed', detail, auditTransaction: await recordRefusal(want, 'settlement_failed') };
  }
  const transaction = await transferWithMemo(want.agent, merchantOf(want.shop), price, { v: 1, t: 'buy', a: want.tokenId, i: want.item.id });
  if (want.shop === 'family') recordFamilyOrder({ itemId: want.item.id, tokenId: want.tokenId, transaction });
  return { outcome: 'bought', item: { id: want.item.id, name: want.item.name }, transaction };
}

/** A purchase in test USDC on Ethereum, simulated. The record on the agent's Concordium account is simulated too. */
export async function simulatedBuyEvm(want: Wanted): Promise<EvmBuyResult> {
  notInSandbox();
  const key = evmKeyOf(want.tokenId, currentFamily().dir);
  if (!key) return { outcome: 'error', status: 409, body: { error: 'agent_has_no_ethereum_key' } };
  const decision = await decide(want);
  if (!decision.ok) return { outcome: 'refused', reason: decision.reason, detail: decision.detail, auditTransaction: await recordRefusal(want, decision.reason) };

  let offer: { payTo?: string; items?: { id: string; usdc: string }[] };
  try {
    offer = (await (await fetch(`${want.merchantUrl}/evm/items`, { signal: AbortSignal.timeout(8_000) })).json()) as typeof offer;
  } catch (err) {
    return { outcome: 'error', status: 502, body: { error: `The shop could not be reached (${(err as Error).message})` } };
  }
  const price = offer.items?.find((i) => i.id === want.item.id)?.usdc;
  if (!offer.payTo || !price || !/^\d+$/.test(price)) return { outcome: 'error', status: 502, body: { error: 'The shop did not give a USDC price for this item' } };
  const sim = simLedger()!;
  let transaction: string;
  try {
    transaction = await sim.usdcTransfer(key.address, offer.payTo, BigInt(price), (address) => usdcBalanceOf(address));
  } catch {
    const detail = 'The agent’s Ethereum address does not have enough test USDC for this.';
    return { outcome: 'refused', reason: 'settlement_failed', detail, auditTransaction: await recordRefusal(want, 'settlement_failed') };
  }
  const memo: JellyMemo = { v: 1, t: 'buy', a: want.tokenId, i: want.item.id, x: transaction, n: EVM_PAY.network, u: price };
  const auditTransaction = await transferWithMemo(account('sponsor'), want.agent.address, 0n, memo).catch(() => undefined);
  return { outcome: 'bought', item: { id: want.item.id, name: want.item.name }, transaction, auditTransaction, amount: price, payer: key.address };
}
