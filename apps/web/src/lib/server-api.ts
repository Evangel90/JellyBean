// How this server reaches the JellyBean API. Server only: it adds the API key, which never goes to the browser.
export const FAMILY_HEADER = 'x-jb-family';

/** Where the API is. On Render the private address arrives as host:port. */
export function apiBase(env: NodeJS.ProcessEnv = process.env): string {
  const url = env.API_URL?.trim();
  if (url) return url.replace(/\/+$/, '');
  const hostport = env.API_HOSTPORT?.trim();
  return hostport ? `http://${hostport}` : 'http://localhost:4020';
}

/**
 * One call to the API from a route handler. `family` is the family the call is made for ('demo' or a
 * parent's address, from the signed family cookie); the API treats a call without it as the demo family.
 */
export function api(path: string, init: RequestInit = {}, family?: string | null): Promise<Response> {
  const headers = new Headers(init.headers);
  const apiKey = process.env.JB_API_KEY?.trim();
  if (apiKey) headers.set('x-jb-api-key', apiKey);
  if (family) headers.set(FAMILY_HEADER, family);
  else headers.delete(FAMILY_HEADER);
  return fetch(`${apiBase()}${path}`, { ...init, headers, cache: 'no-store', signal: AbortSignal.timeout(30_000) });
}
