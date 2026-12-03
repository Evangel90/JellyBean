// The browser's only way to the JellyBean API. Runs on the server, so the API key it adds never
// reaches the browser. Replaces the old `/api/*` rewrite, which cut requests at 30 seconds.
import type { NextRequest } from 'next/server';
import { KID_COOKIE, childMayCall, kidOf } from '@/lib/kidmode';
import { SESSION_COOKIE, SIGN_IN_FIRST, gate, isPublicApi, signedIn } from '@/lib/session';

export const dynamic = 'force-dynamic';
// For hosts that enforce a per-route limit (Vercel does; `next start` on Render does not).
export const maxDuration = 300;

/** How long we wait for the API to start answering. Slow actions answer 202 and are polled, so this is generous. */
const TIMEOUT_MS = Number(process.env.JB_PROXY_TIMEOUT_MS) || 120_000;
const MAX_BODY_BYTES = 256 * 1024;

// Only what the API needs. The visitor's cookies and any Authorization header stay here.
const REQUEST_HEADERS = ['content-type', 'accept', 'prefer', 'if-none-match'];
const RESPONSE_HEADERS = ['content-type', 'cache-control', 'etag', 'retry-after', 'preference-applied', 'location'];

function apiBase(): string {
  const url = process.env.API_URL?.trim();
  if (url) return url.replace(/\/+$/, '');
  // On Render the private address arrives as host:port.
  const hostport = process.env.API_HOSTPORT?.trim();
  return hostport ? `http://${hostport}` : 'http://localhost:4020';
}

const json = (status: number, error: string) => Response.json({ error }, { status, headers: { 'cache-control': 'no-store' } });

async function forward(request: NextRequest, context: { params: Promise<{ path: string[] }> }): Promise<Response> {
  const { path } = await context.params;
  if (path.some((s) => !s || s === '.' || s === '..' || /[/\\]/.test(s))) return json(400, 'invalid_path');

  // The proxy file checks this first; checking again here means the data never depends on that alone.
  if (!isPublicApi(request.method, path) && !signedIn(request.cookies.get(SESSION_COOKIE)?.value, gate())) return json(401, SIGN_IN_FIRST);

  // A device in child mode may make only the calls that child's pages need.
  const kid = kidOf(request.cookies.get(KID_COOKIE)?.value);
  if (kid && !childMayCall(request.method, path, request.nextUrl.searchParams.get('agent'), kid)) return json(403, 'child_mode');

  const headers = new Headers();
  for (const name of REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const key = process.env.JB_API_KEY?.trim();
  if (key) headers.set('x-jb-api-key', key);

  let body: ArrayBuffer | undefined;
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    body = await request.arrayBuffer();
    if (body.byteLength > MAX_BODY_BYTES) return json(413, 'request_too_large');
  }

  const target = `${apiBase()}/${path.map(encodeURIComponent).join('/')}${request.nextUrl.search}`;
  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body: body && body.byteLength ? body : undefined,
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    const timedOut = (err as Error)?.name === 'TimeoutError';
    if (!timedOut) console.error(`api proxy: ${request.method} /${path.join('/')} failed:`, (err as Error)?.message ?? err);
    return timedOut ? json(504, 'The JellyBean API took too long to answer') : json(502, 'The JellyBean API could not be reached');
  }

  const out = new Headers();
  for (const name of RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) out.set(name, value);
  }
  // Family data must never sit in a shared cache.
  if (!out.has('cache-control')) out.set('cache-control', 'no-store');
  // The body is passed through as a stream, with the API's own status.
  return new Response(request.method === 'HEAD' || upstream.status === 204 || upstream.status === 304 ? null : upstream.body, { status: upstream.status, headers: out });
}

export { forward as GET, forward as HEAD, forward as POST, forward as PUT, forward as PATCH, forward as DELETE };
