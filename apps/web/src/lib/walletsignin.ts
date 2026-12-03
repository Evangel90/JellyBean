// Signing in with a Concordium wallet. Server only.
//
// 1. The browser asks for a challenge for an account. It is a short text the wallet shows the parent.
// 2. The wallet signs it. Only the holder of the account's key can.
// 3. The browser sends the text and the signature back. We check the text is one we wrote (an HMAC,
//    so nothing is stored), that it has not expired or been used, and ask the API whether that
//    account signed it. The API checks against the account's keys on chain.
//
// The same steps are used again to leave child mode (app/kid/session/leave), so a child cannot
// open the parent pages of a wallet family.
import { createHmac, randomBytes } from 'node:crypto';
import type { NextRequest } from 'next/server';
import { isAddress, sessionKey } from './family';
import { failureLimit, visitor } from './ratelimit';
import { api } from './server-api';
import { overHttps, sameSecret } from './session';

/** How long a parent has to approve the message in their wallet. */
export const CHALLENGE_SECONDS = 5 * 60;

const sign = (message: string, env?: NodeJS.ProcessEnv) => createHmac('sha256', sessionKey('jb-wallet-challenge', env)).update(message).digest('base64url');

/** The site's own address as the visitor sees it, looking through the host's proxy. */
export function siteOrigin(request: NextRequest): string {
  const host = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() || request.headers.get('host') || request.nextUrl.host;
  return `${overHttps(request.headers, request.nextUrl) ? 'https' : 'http'}://${host}`;
}

/** The text a wallet is asked to sign, and the token that lets us recognise it later. */
export function makeChallenge(address: string, origin: string, now = Date.now(), env?: NodeJS.ProcessEnv): { message: string; token: string; expiresAt: string } {
  const expiresAt = new Date(now + CHALLENGE_SECONDS * 1000).toISOString();
  const message = [
    'JellyBean sign-in',
    '',
    'Signing this message shows that you hold this account. It sends no transaction and costs nothing.',
    '',
    `Account: ${address}`,
    `Site: ${origin}`,
    `Nonce: ${randomBytes(16).toString('hex')}`,
    `Expires: ${expiresAt}`,
  ].join('\n');
  return { message, token: sign(message, env), expiresAt };
}

/** Whether `message` is a challenge we wrote for `address` that can still be answered. */
export function checkChallenge(address: unknown, message: unknown, token: unknown, now = Date.now(), env?: NodeJS.ProcessEnv): 'ok' | 'invalid' | 'expired' {
  if (!isAddress(address) || typeof message !== 'string' || typeof token !== 'string' || message.length > 600 || token.length > 100) return 'invalid';
  if (!sameSecret(token, sign(message, env))) return 'invalid';
  const line = (name: string) => message.split('\n').find((l) => l.startsWith(`${name}: `))?.slice(name.length + 2);
  // The token only shows we wrote the text. It must also be the text written for this account.
  if (line('Account') !== address) return 'invalid';
  const expires = Date.parse(line('Expires') ?? '');
  if (!Number.isFinite(expires) || expires <= now) return 'expired';
  return 'ok';
}

// A challenge is good for one sign-in. Used ones are remembered in memory until they would have expired anyway.
const used = new Map<string, number>();
function useOnce(token: string, now: number): boolean {
  for (const [key, until] of used) if (until <= now) used.delete(key);
  if (used.has(token)) return false;
  used.set(token, now + CHALLENGE_SECONDS * 1000);
  return true;
}

// Failed checks, counted like wrong passcodes. Each one costs the API a read from the chain.
const limit = failureLimit({ perVisitor: 8, overall: 60 });

export type WalletCheck = { ok: true; address: string } | { ok: false; status: number; error: string; text: string; retryAfter?: number };

const refuse = (status: number, error: string, text: string, retryAfter?: number): WalletCheck => ({ ok: false, status, error, text, retryAfter });

/**
 * Checks a signed challenge. `body` is what the browser posted: { address, message, token, signature }.
 * With `mustBe`, the account also has to be that one (leaving child mode).
 */
export async function verifyWalletSignIn(request: NextRequest, body: unknown, mustBe?: string): Promise<WalletCheck> {
  const { address, message, token, signature } = (body ?? {}) as Record<string, unknown>;
  const now = Date.now();
  const who = visitor(request);
  const locked = limit.lockedFor(who, now);
  if (locked > 0) {
    const minutes = Math.ceil(locked / 60);
    return refuse(429, 'wait', `Too many failed tries. Wait ${minutes} minute${minutes === 1 ? '' : 's'}, then try again.`, locked);
  }
  if (!signature || typeof signature !== 'object') return refuse(400, 'invalid_request', 'The wallet did not return a signature.');
  const state = checkChallenge(address, message, token, now);
  if (state === 'expired') return refuse(401, 'challenge_expired', 'That sign-in request has expired. Try again.');
  if (state === 'invalid') {
    limit.record(who, now);
    return refuse(401, 'challenge_not_valid', 'That sign-in request was not made by this site. Try again.');
  }
  if (mustBe && address !== mustBe) return refuse(403, 'another_account', 'That is a different account from the one this family is signed in with. Switch account in your wallet and try again.');
  if (!useOnce(token as string, now)) return refuse(401, 'challenge_used', 'That sign-in request has already been used. Try again.');

  let res: Response;
  try {
    res = await api('/auth/verify-signature', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ address, message, signature }) });
  } catch {
    return refuse(502, 'not_reachable', 'The JellyBean API could not be reached, so the signature was not checked. Try again in a moment.');
  }
  const answer = (await res.json().catch(() => null)) as { ok?: unknown; error?: unknown } | null;
  if (res.ok && answer?.ok === true) {
    limit.clear(who);
    return { ok: true, address: address as string };
  }
  if (res.status === 401 || res.status === 400) {
    limit.record(who, now);
    return answer?.error === 'invalid_address'
      ? refuse(400, 'invalid_address', 'That is not a Concordium account address.')
      : refuse(401, 'signature_not_valid', 'The signature did not match that account, so you are not signed in. Check the account selected in your wallet and try again.');
  }
  if (res.status === 404) return refuse(502, 'not_supported', 'This server’s API does not check wallet signatures yet. Restart the API and try again.');
  return refuse(502, 'not_checked', 'The signature could not be checked just now (the chain or the API did not answer). Try again in a moment.');
}
