// "Child mode": which child is using this device. Server only.
//
// A child picks themselves at /kid/who and enters their PIN (the API checks it). This file then signs
// a cookie naming their agent. While that cookie is there, the device can open only that child's
// pages and make only the API calls those pages need, for that agent. The parent pages are closed
// until someone leaves child mode. That asks for the family passcode (demo family, when one is set)
// or a fresh signature from the parent's wallet (a wallet family).
import { createHmac } from 'node:crypto';
import { DEMO_FAMILY, isAddress, sessionKey } from './family';
import { sameSecret } from './session';

export const KID_COOKIE = 'jb_kid';
/** A child stays signed in for twelve hours. A changed PIN is asked for at the next sign-in, not before. */
export const KID_SECONDS = 12 * 60 * 60;
/** The agent a child page's address names when it has no `agent` value. The proxy file swaps in the signed-in child's own. */
export const DEFAULT_AGENT = '1628';

const sign = (body: string, env?: NodeJS.ProcessEnv) => createHmac('sha256', sessionKey('jb-kid', env)).update(body).digest('base64url');

/**
 * A cookie value saying "this device is being used by the child with this agent, in this family":
 * `k2.<agent>.<family>.<expiry ms>.<HMAC>`. The family is part of what is signed, so the cookie means
 * nothing once the browser is signed in as a different family.
 */
export function issueKid(tokenId: string, family: string, now = Date.now(), env?: NodeJS.ProcessEnv): string {
  const body = `k2.${tokenId}.${family}.${now + KID_SECONDS * 1000}`;
  return `${body}.${sign(body, env)}`;
}

/** The agent this device is in child mode for, or null. `family` is the family the browser is signed in as now. */
export function kidOf(value: string | undefined, family: string | null, now = Date.now(), env?: NodeJS.ProcessEnv): string | null {
  if (!family || !value || value.length > 260) return null;
  const parts = value.split('.');
  if (parts.length !== 5 || parts[0] !== 'k2' || !/^\d{1,12}$/.test(parts[1]!) || !/^\d{13,14}$/.test(parts[3]!)) return null;
  if (parts[2] !== DEMO_FAMILY && !isAddress(parts[2])) return null;
  const expires = Number(parts[3]);
  if (expires <= now || expires > now + KID_SECONDS * 1000 + 60_000) return null;
  if (!sameSecret(parts[4]!, sign(`k2.${parts[1]}.${parts[2]}.${parts[3]}`, env))) return null;
  // A child cookie from another family is treated as if it were not there.
  return parts[2] === family ? parts[1]! : null;
}

const read = (method: string) => method === 'GET' || method === 'HEAD';

/**
 * Whether a device in child mode may make this API call. `segments` are the path parts after /api and
 * `agentQuery` is the `agent` query value. Everything not listed is refused: a child cannot change
 * rules, top up, see a sibling, reach the family jar or touch a PIN.
 */
export function childMayCall(method: string, segments: string[], agentQuery: string | null, kid: string): boolean {
  const verb = method.toUpperCase();
  const [a, b, c, d, e, f] = segments;
  const n = segments.length;

  if (a === 'agents') {
    if (b !== kid) return false;
    if (n === 2) return read(verb);
    if (c === 'chat') {
      if (n === 3) return verb === 'POST';
      if (n === 4 && d === 'history') return read(verb) || verb === 'DELETE';
      return n === 4 && read(verb);
    }
    if (c === 'buy') return n === 3 && verb === 'POST';
    if (c === 'purchases') return n === 4 && read(verb);
    if (c === 'lessons') return (n === 5 && e === 'complete' && verb === 'POST') || (n === 6 && e === 'completions' && Boolean(f) && read(verb));
    if (c === 'goals') return n === 5 && e === 'contribute' && verb === 'POST';
    return false;
  }
  if (!read(verb)) return false;
  if (a === 'lessons') return n <= 2 && agentQuery === kid;
  if (a === 'goals') return (n === 1 && agentQuery === kid) || (n === 3 && b === 'jobs');
  if (a === 'shops') return n === 3 && c === 'items';
  if (a === 'familyshop') return b === 'items' && n <= 3;
  if (a === 'chat') return n === 2 && b === 'mode';
  if (a === 'badge') return n === 2;
  return n === 1 && (a === 'health' || a === 'children');
}

/** Only ever send a child to one of the child pages. */
export function safeKidNext(next: unknown): string | null {
  if (typeof next !== 'string' || next.length > 300) return null;
  return /^\/kid(\/(chat|shop|goals|lesson|activity))?(\?[\w=&%.-]*)?$/.test(next) ? next : null;
}
