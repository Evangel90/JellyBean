// The paying side of a purchase on an EVM chain: what a child agent runs to buy with test USDC.
// Same steps and same answers as the Concordium buyer, so callers treat the two alike.
import { Buffer } from 'node:buffer';
import { evmKeyOf } from './keys.ts';
import { signEvmPayment, type EvmRequirements } from './pay.ts';

export type EvmBuyResult =
  | { outcome: 'bought'; item: { id: string; name: string }; transaction: string; auditTransaction?: string; amount: string; payer: string }
  | { outcome: 'refused'; reason: string; detail: string; auditTransaction?: string }
  | { outcome: 'error'; status: number; body: unknown };

/** Asks a shop for an item, signs the USDC payment it asks for, and returns what happened. */
export async function buyItemEvm(opts: { url: string; tokenId: string; badge: string; keysDir?: string }): Promise<EvmBuyResult> {
  const key = evmKeyOf(opts.tokenId, opts.keysDir);
  if (!key) return { outcome: 'error', status: 409, body: { error: 'agent_has_no_ethereum_key' } };
  const headers = { 'x-agent-badge': opts.badge, 'x-payer-address': key.address };
  const first = await fetch(opts.url, { headers });
  const offer = (await first.json()) as any;
  if (first.status === 403 && offer.refused) return { outcome: 'refused', reason: offer.reason, detail: offer.detail, auditTransaction: offer.auditTransaction };
  if (first.status !== 402) return { outcome: 'error', status: first.status, body: offer };

  const requirements = offer.accepts[0] as EvmRequirements;
  const payment = await signEvmPayment(opts.tokenId, key.address, requirements, opts.keysDir);
  const second = await fetch(opts.url, { headers: { ...headers, 'payment-signature': Buffer.from(JSON.stringify(payment)).toString('base64') } });
  const body = (await second.json()) as any;
  if (second.ok) return { outcome: 'bought', item: body.item, transaction: body.receipt.transaction, auditTransaction: body.receipt.auditTransaction, amount: requirements.amount, payer: key.address };
  if (second.status === 403 && body.refused) return { outcome: 'refused', reason: body.reason, detail: body.detail, auditTransaction: body.auditTransaction };
  return { outcome: 'error', status: second.status, body };
}
