// The key between the web app and this API. The API holds the family's keys (development custody),
// so on a public host nothing but the shop-facing routes may be called without it.
import { createHash, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

/** The header the web app's server-side proxy sends. `Authorization: Bearer <key>` works too. */
export const API_KEY_HEADER = 'x-jb-api-key';

const PUBLIC_GET = [
  /^\/health$/, // platform health check
  /^\/badge\/[^/]+$/, // anyone may check a badge
  /^\/familyshop\/items$/, // the family shop's storefront
  /^\/familyshop\/items\/[^/]+$/, // and its x402 endpoint, called by agents
  /^\/shops\/[^/]+\/items$/, // public catalogues
  /^\/evm\/0x[0-9a-fA-F]{40}$/, // a shop on an EVM chain resolving a payer to its agent
];

/**
 * True for the routes that shops, agents and badge checkers call with no key.
 * Everything else, including any path this does not recognise, needs the key.
 */
export function isPublicRoute(method: string, path: string): boolean {
  // Express matches paths literally, but nothing odd is ever waved through as public.
  if (path.includes('..') || path.includes('//') || path.includes('\\') || path.includes('%')) return false;
  // Shops call the facilitator; refusal reports are checked against the shop's signature there.
  if (path.startsWith('/facilitator/')) return true;
  const verb = method.toUpperCase();
  if (verb !== 'GET' && verb !== 'HEAD') return false;
  return PUBLIC_GET.some((pattern) => pattern.test(path));
}

const digest = (value: string) => createHash('sha256').update(value).digest();

/** Compares two secrets without leaking where they differ or how long they are. */
export function sameSecret(given: string, expected: string): boolean {
  return timingSafeEqual(digest(given), digest(expected));
}

/** The key a request carries, from either header. */
export function keyFrom(headers: Record<string, string | string[] | undefined>): string | undefined {
  const direct = headers[API_KEY_HEADER];
  if (typeof direct === 'string' && direct) return direct;
  const auth = headers.authorization;
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) return auth.slice(7).trim() || undefined;
  return undefined;
}

/** Whether a request may go ahead. With no key configured everything may, as in local development. */
export function allowed(configuredKey: string | undefined, method: string, path: string, headers: Record<string, string | string[] | undefined>): boolean {
  if (!configuredKey) return true;
  if (isPublicRoute(method, path)) return true;
  const given = keyFrom(headers);
  return given !== undefined && sameSecret(given, configuredKey);
}

let selfCallsPatched = false;

/**
 * Some route modules (the chat tools) call this same API over HTTP on localhost. Those calls are ours,
 * so they carry the key: requests from this process to its own origin get the header added.
 */
function keySelfCalls(key: string, port: number): void {
  if (selfCallsPatched) return;
  selfCallsPatched = true;
  const origins = new Set([`http://localhost:${port}`, `http://127.0.0.1:${port}`]);
  const plainFetch = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    let origin: string | undefined;
    try {
      origin = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url).origin;
    } catch {
      // Not a URL we can read: leave the call alone.
    }
    if (!origin || !origins.has(origin)) return plainFetch(input, init);
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    headers.set(API_KEY_HEADER, key);
    return plainFetch(input, { ...init, headers });
  };
}

/**
 * Express middleware: when `JB_API_KEY` is set, every route but the public ones answers 401 without it.
 * Mount it first, before the body parser.
 */
export function apiKeyGuard(env: NodeJS.ProcessEnv = process.env) {
  const key = env.JB_API_KEY?.trim() || undefined;
  if (key) {
    keySelfCalls(key, Number(env.PORT ?? 4020));
    if (key.length < 24) console.warn('JellyBean API: JB_API_KEY is short. Use at least 32 random characters (openssl rand -hex 32).');
  } else if (!env.VITEST) {
    console.warn(
      'JellyBean API: JB_API_KEY is not set, so every route is open to anyone who can reach this port. ' +
        'That is fine on your own machine. Set JB_API_KEY before putting this on a public host.',
    );
  }
  return (req: Request, res: Response, next: NextFunction): void => {
    if (allowed(key, req.method, req.path, req.headers)) return void next();
    res.status(401).json({ error: 'api_key_required' });
  };
}
