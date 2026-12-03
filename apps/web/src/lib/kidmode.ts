// "Child mode": which child is using this device. Server only.
//
// A child picks themselves at /kid/who and enters their PIN (the API checks it). This file then signs
// a cookie naming their agent. While that cookie is there, the device can open only that child's
// pages and make only the API calls those pages need, for that agent. The parent pages are closed
// until someone leaves child mode, which asks for the family passcode when one is set.
import { createHmac } from 'node:crypto';
import { sameSecret } from './session';

export const KID_COOKIE = 'jb_kid';
/** A child stays signed in for twelve hours. A changed PIN is asked for at the next sign-in, not before. */
export const KID_SECONDS = 12 * 60 * 60;
/** The agent a child page shows when its address names none. */
export const DEFAULT_AGENT = '1628';

let warned = false;
function key(env: NodeJS.ProcessEnv = process.env): Buffer {
  const secret = env.JB_SESSION_SECRET?.trim();
  if (!secret && !warned && env.NODE_ENV === 'production') {
    warned = true;
    console.warn('JellyBean web: JB_SESSION_SECRET is not set, so child sessions are signed with a built-in value anyone can read in the source. Set it on any shared host.');
  }
  return createHmac('sha256', secret || 'jellybean-local-only').update('jb-kid').digest();
}

const sign = (body: string, env?: NodeJS.ProcessEnv) => createHmac('sha256', key(env)).update(body).digest('base64url');

/** A cookie value saying "this device is being used by the child with this agent": `k1.<agent>.<expiry ms>.<HMAC>`. */
export function issueKid(tokenId: string, now = Date.now(), env?: NodeJS.ProcessEnv): string {
  const body = `k1.${tokenId}.${now + KID_SECONDS * 1000}`;
  return `${body}.${sign(body, env)}`;
}

/** The agent this device is in child mode for, or null. */
export function kidOf(value: string | undefined, now = Date.now(), env?: NodeJS.ProcessEnv): string | null {
  if (!value || value.length > 200) return null;
  const parts = value.split('.');
  if (parts.length !== 4 || parts[0] !== 'k1' || !/^\d{1,12}$/.test(parts[1]!) || !/^\d{13,14}$/.test(parts[2]!)) return null;
  const expires = Number(parts[2]);
  if (expires <= now || expires > now + KID_SECONDS * 1000 + 60_000) return null;
  return sameSecret(parts[3]!, sign(`k1.${parts[1]}.${parts[2]}`, env)) ? parts[1]! : null;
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

/** Where the JellyBean API is, and the key this server adds. Used by the route handlers that check a PIN. */
export function api(path: string, init: RequestInit = {}): Promise<Response> {
  const url = process.env.API_URL?.trim()?.replace(/\/+$/, '') || (process.env.API_HOSTPORT?.trim() ? `http://${process.env.API_HOSTPORT.trim()}` : 'http://localhost:4020');
  const headers = new Headers(init.headers);
  const apiKey = process.env.JB_API_KEY?.trim();
  if (apiKey) headers.set('x-jb-api-key', apiKey);
  return fetch(`${url}${path}`, { ...init, headers, cache: 'no-store', signal: AbortSignal.timeout(30_000) });
}

/** Only ever send a child to one of the child pages. */
export function safeKidNext(next: unknown): string | null {
  if (typeof next !== 'string' || next.length > 300) return null;
  return /^\/kid(\/(chat|shop|goals|lesson|activity))?(\?[\w=&%.-]*)?$/.test(next) ? next : null;
}
