// Helpers shared by every route module.
import type { Response } from 'express';

/**
 * In development the API holds the parent, treasury and agent keys and signs for them.
 * With a browser wallet connected the parent signs instead, and these routes are switched off.
 */
export const devSigner = process.env.NODE_ENV !== 'production' && process.env.JB_DEV_SIGNER !== '0';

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

/** Answers 502 for a failure in something upstream (chain node, registry, history service). */
export function fail(res: Response, err: unknown): void {
  console.error('upstream failure:', err);
  res.status(502).json({ error: String((err as Error).message ?? err) });
}
