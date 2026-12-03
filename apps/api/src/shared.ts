// Helpers shared by every route module.
import type { Response } from 'express';
import { walletRefusal } from '@jellybean/concordium';
import { currentFamily } from './family-context.ts';

/**
 * In development the API holds the parent, treasury and agent keys and signs for them.
 * With a browser wallet connected the parent signs instead, and these routes are switched off.
 */
export const devSigner = process.env.NODE_ENV !== 'production' && process.env.JB_DEV_SIGNER !== '0';

/**
 * Whether the current family's actions can be signed. The demo family needs the server to hold its
 * keys (`devSigner`). A family that signed in with a wallet always can: the wallet signs for the
 * parent, and this server holds the family jar and the agents' keys.
 */
export const canSign = (): boolean => (currentFamily().demo ? devSigner : true);

/** Who signs the parent's transactions for the current family. Sent next to `devSigner` in answers. */
export const signing = (): 'server' | 'wallet' => (currentFamily().demo ? 'server' : 'wallet');

const tails = new Map<string, Promise<unknown>>();

/**
 * Runs jobs that send transactions from one account strictly one after another, across the whole
 * API, so the account's nonce stays in order. `sender` is the account's address.
 */
export function inOrder<T>(sender: string, job: () => Promise<T>): Promise<T> {
  const tail = tails.get(sender) ?? Promise.resolve();
  const next = tail.then(job, job);
  tails.set(sender, next.catch(() => undefined));
  return next;
}

/**
 * Answers 502 for a failure in something upstream (chain node, registry, history service), and 409
 * when the parent's wallet declined the transaction or did not answer in time.
 */
export function fail(res: Response, err: unknown): void {
  const refusal = walletRefusal(err);
  if (refusal) return void res.status(409).json({ error: refusal, message: String((err as Error).message).replace(/^\w+:\s*/, '') });
  console.error('upstream failure:', err);
  res.status(502).json({ error: String((err as Error).message ?? err) });
}
