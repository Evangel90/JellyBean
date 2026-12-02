// The paying side of a purchase: what a child agent runs when it wants to buy something.
import type { PaymentRequirements } from '@x402/core/types';
import type { Account } from './wallet.ts';
import { createMemoPayment, encodeHeader } from './x402.ts';

export type BuyResult =
  | { outcome: 'bought'; item: { id: string; name: string }; transaction: string }
  | { outcome: 'refused'; reason: string; detail: string; auditTransaction?: string }
  | { outcome: 'error'; status: number; body: unknown };

/** Asks a merchant for an item, pays the x402 request with a memo, and returns what happened. */
export async function buyItem(opts: { url: string; agent: Account; badge: string; tokenId: string }): Promise<BuyResult> {
  const headers = { 'x-agent-badge': opts.badge };
  const first = await fetch(opts.url, { headers });
  const offer = (await first.json()) as any;
  if (first.status === 403 && offer.refused) return { outcome: 'refused', reason: offer.reason, detail: offer.detail, auditTransaction: offer.auditTransaction };
  if (first.status !== 402) return { outcome: 'error', status: first.status, body: offer };

  const requirements = offer.accepts[0] as PaymentRequirements;
  const payment = await createMemoPayment(opts.agent, requirements, { v: 1, t: 'buy', a: opts.tokenId, i: offer.item.id });
  const second = await fetch(opts.url, { headers: { ...headers, 'payment-signature': encodeHeader(payment) } });
  const body = (await second.json()) as any;
  if (second.ok) return { outcome: 'bought', item: body.item, transaction: body.receipt.transaction };
  if (second.status === 403 && body.refused) return { outcome: 'refused', reason: body.reason, detail: body.detail, auditTransaction: body.auditTransaction };
  return { outcome: 'error', status: second.status, body };
}
