// Which family this browser is signed in as. Server only.
//
// There are two kinds (docs/FAMILIES.md). The demo family is the sample one whose keys the server
// holds; anyone may open it with "Try the demo" (plus the family passcode where one is set). A real
// family is one parent's Concordium account: the parent proves they hold it by signing a message in
// their wallet (see lib/walletsignin.ts), and from then on their wallet signs their transactions.
//
// This file signs the cookie that says which one. The API proxy turns it into the `x-jb-family`
// header, which is the only thing the API trusts to tell families apart.
import { createHmac } from 'node:crypto';
import { sameSecret, signedIn, type Gate } from './session';

export const FAMILY_COOKIE = 'jb_family';
/** A family stays signed in for twelve hours. */
export const FAMILY_SECONDS = 12 * 60 * 60;
export const DEMO_FAMILY = 'demo';

/** A Concordium account address: 50 base58 characters. The API checks the checksum; this keeps junk out of the cookie. */
export const isAddress = (value: unknown): value is string => typeof value === 'string' && /^[1-9A-HJ-NP-Za-km-z]{50}$/.test(value);

let warned = false;
/** A signing key for one purpose, from JB_SESSION_SECRET. Without the secret (local development) a built-in value is used. */
export function sessionKey(purpose: string, env: NodeJS.ProcessEnv = process.env): Buffer {
  const secret = env.JB_SESSION_SECRET?.trim();
  if (!secret && !warned && env.NODE_ENV === 'production') {
    warned = true;
    console.warn('JellyBean web: JB_SESSION_SECRET is not set, so family and child sessions are signed with a built-in value anyone can read in the source. Set it on any shared host.');
  }
  return createHmac('sha256', secret || 'jellybean-local-only').update(purpose).digest();
}

const sign = (body: string, env?: NodeJS.ProcessEnv) => createHmac('sha256', sessionKey('jb-family', env)).update(body).digest('base64url');

/** A cookie value saying "this browser is signed in as this family": `f1.<demo|address>.<expiry ms>.<HMAC>`. */
export function issueFamily(id: string, now = Date.now(), env?: NodeJS.ProcessEnv): string {
  if (id !== DEMO_FAMILY && !isAddress(id)) throw new Error('A family is "demo" or a Concordium account address.');
  const body = `f1.${id}.${now + FAMILY_SECONDS * 1000}`;
  return `${body}.${sign(body, env)}`;
}

/** The family this cookie value names: 'demo', a parent's account address, or null. */
export function familyOf(value: string | undefined, now = Date.now(), env?: NodeJS.ProcessEnv): string | null {
  if (!value || value.length > 200) return null;
  const parts = value.split('.');
  if (parts.length !== 4 || parts[0] !== 'f1' || !/^\d{13,14}$/.test(parts[2]!)) return null;
  const id = parts[1]!;
  if (id !== DEMO_FAMILY && !isAddress(id)) return null;
  const expires = Number(parts[2]);
  // Never trust an expiry further out than we would have issued.
  if (expires <= now || expires > now + FAMILY_SECONDS * 1000 + 60_000) return null;
  return sameSecret(parts[3]!, sign(`f1.${id}.${parts[2]}`, env)) ? id : null;
}

/**
 * The family a request may act as, or null when it must sign in first.
 * The passcode guards the demo family only: where one is set, the demo also needs the passcode
 * session (lib/session.ts). A wallet family never needs it; its proof is the wallet's signature.
 */
export function familySession(familyCookie: string | undefined, passcodeCookie: string | undefined, settings: Gate): string | null {
  const family = familyOf(familyCookie);
  if (!family) return null;
  if (family === DEMO_FAMILY && !signedIn(passcodeCookie, settings)) return null;
  return family;
}

/** "3Ecg…Wsm6" */
export const shortAddress = (address: string) => (address.length > 12 ? `${address.slice(0, 4)}…${address.slice(-4)}` : address);
