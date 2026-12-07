// The family passcode gate. Server only: used by src/proxy.ts and the route handlers.
//
// This is one shared passcode that guards the DEMO family (lib/family.ts), not an account per person.
// A real parent signs in with their own wallet and never needs it. With JB_FAMILY_PASSCODE unset
// (local development) the gate is off and the demo is open to anyone who presses "Try the demo".
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE = 'jb_session';
export const SESSION_SECONDS = 12 * 60 * 60;
/** Where a signed-in person lands when they did not ask for a particular page. */
export const HOME_AFTER_SIGN_IN = '/parent';

export type Gate =
  | { on: false }
  /** `ready` is false when the passcode is set but there is no secret to sign sessions with: nobody can get in. */
  | { on: true; ready: false }
  | { on: true; ready: true; passcode: string; key: Buffer };

let warned = false;

/** Reads the gate's settings from the server environment. */
export function gate(env: NodeJS.ProcessEnv = process.env): Gate {
  const passcode = env.JB_FAMILY_PASSCODE?.trim();
  if (!passcode) {
    if (!warned && env.JB_API_KEY && env.NODE_ENV === 'production') {
      warned = true;
      console.warn(
        'JellyBean web: JB_API_KEY is set but JB_FAMILY_PASSCODE is not. The API key only stops direct calls to the API; ' +
          'anyone who can open this site can still use every page. Set JB_FAMILY_PASSCODE and JB_SESSION_SECRET on a public host.',
      );
    }
    return { on: false };
  }
  const secret = env.JB_SESSION_SECRET?.trim();
  if (!secret || secret.length < 16) {
    if (!warned) {
      warned = true;
      console.error('JellyBean web: JB_FAMILY_PASSCODE is set but JB_SESSION_SECRET is missing or shorter than 16 characters. Sign-in is refused until it is set.');
    }
    return { on: true, ready: false };
  }
  // The signing key depends on the passcode too, so changing the passcode signs everyone out.
  return { on: true, ready: true, passcode, key: createHmac('sha256', secret).update(`jb-session:${passcode}`).digest() };
}

const sign = (key: Buffer, body: string) => createHmac('sha256', key).update(body).digest('base64url');
const digest = (value: string) => createHash('sha256').update(value).digest();

/** Compares two secrets without leaking where they differ or how long they are. */
export function sameSecret(given: string, expected: string): boolean {
  return timingSafeEqual(digest(given), digest(expected));
}

/** A session value good for twelve hours: `v1.<expiry ms>.<HMAC>`. It names nobody: there is one shared passcode. */
export function issueSession(key: Buffer, now = Date.now()): string {
  const body = `v1.${now + SESSION_SECONDS * 1000}`;
  return `${body}.${sign(key, body)}`;
}

export function validSession(key: Buffer, value: string | undefined, now = Date.now()): boolean {
  if (!value || value.length > 200) return false;
  const parts = value.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1' || !/^\d{13,14}$/.test(parts[1]!)) return false;
  const expires = Number(parts[1]);
  // Never trust an expiry further out than we would have issued.
  if (expires <= now || expires > now + SESSION_SECONDS * 1000 + 60_000) return false;
  return sameSecret(parts[2]!, sign(key, `v1.${parts[1]}`));
}

/** True when this request has typed the demo's passcode, or there is none. Which family it is comes from lib/family.ts. */
export function signedIn(cookieValue: string | undefined, settings: Gate = gate()): boolean {
  if (!settings.on) return true;
  return settings.ready && validSession(settings.key, cookieValue);
}

/** The cookie attributes. `Secure` is added whenever the visitor came over HTTPS. */
export function cookieOptions(secure: boolean, maxAge = SESSION_SECONDS) {
  return { httpOnly: true, sameSite: 'lax' as const, secure, path: '/', maxAge };
}

/** Whether the visitor's connection is HTTPS, looking through the host's proxy. */
export function overHttps(headers: Headers, url: URL): boolean {
  const forwarded = headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
  return forwarded ? forwarded === 'https' : url.protocol === 'https:';
}

const PUBLIC_PAGES = new Set([
  '/', '/check', '/merchants', '/store', '/store/product', '/wallet-setup', '/simulated',
  '/sign-in', '/sign-in/who', '/sign-in/attempt', '/sign-in/demo', '/sign-in/wallet/challenge', '/sign-in/wallet/verify', '/sign-out',
]);

/** Pages anyone may open: the landing page, badge check, merchant guide, the outside shop, the wallet guide, the page about simulated transactions, and sign-in. */
export function isPublicPage(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return PUBLIC_PAGES.has(path || '/');
}

/**
 * API paths the public pages need, given the segments after /api.
 * Badge checks, shop catalogues and the health check. Everything else is the family's.
 */
export function isPublicApi(method: string, segments: string[]): boolean {
  const verb = method.toUpperCase();
  if (verb !== 'GET' && verb !== 'HEAD') return false;
  if (segments.some((s) => !s || s === '.' || s === '..' || /[/\\%]/.test(s))) return false;
  if (segments.length === 1) return segments[0] === 'health';
  if (segments.length === 2) return segments[0] === 'badge';
  return segments.length === 3 && segments[0] === 'shops' && segments[2] === 'items';
}

/** Only ever send people back to a page on this site. */
export function safeNext(next: unknown): string {
  if (typeof next !== 'string' || next.length > 512) return HOME_AFTER_SIGN_IN;
  if (!next.startsWith('/') || next.startsWith('//') || /[\\\u0000-\u001f]/.test(next)) return HOME_AFTER_SIGN_IN;
  if (/^\/(sign-in|sign-out|api|_next)(\/|\?|$)/.test(next)) return HOME_AFTER_SIGN_IN;
  return next;
}

export const SIGN_IN_FIRST = 'Sign in first, at /sign-in';
