import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { API_KEY_HEADER, allowed, apiKeyGuard, isPublicRoute, keyFrom, sameSecret } from './auth.ts';

const KEY = 'k'.repeat(40);

// Every route the shops, agents and badge checkers call.
const PUBLIC: [string, string][] = [
  ['GET', '/health'],
  ['HEAD', '/health'],
  ['GET', '/badge/1628'],
  ['GET', '/badge/4hXCdgNTxgM7LNm8nFJEfjDhEcyjjqQnPSRyBS9QgmHKQVxKRf'],
  ['GET', '/facilitator/supported'],
  ['POST', '/facilitator/verify'],
  ['POST', '/facilitator/settle'],
  ['POST', '/facilitator/audit/refusal'],
  ['GET', '/familyshop/items'],
  ['GET', '/familyshop/items/sticker-pack'],
  ['GET', '/shops/outside/items'],
  ['GET', '/shops/family/items'],
  ['GET', '/evm/0x0000000000000000000000000000000000000001'],
];

// Every other route the API has today, plus paths that try to look public.
const PROTECTED: [string, string][] = [
  ['GET', '/family'],
  ['GET', '/agents/1628'],
  ['GET', '/agents/1628/timeline'],
  ['POST', '/agents'],
  ['GET', '/agents/jobs/abc'],
  ['POST', '/agents/jobs/abc/retry'],
  ['POST', '/agents/1628/rules'],
  ['POST', '/agents/1628/topup'],
  ['POST', '/agents/1628/buy'],
  ['GET', '/agents/1628/purchases/abc'],
  ['POST', '/agents/1628/revoke'],
  ['GET', '/agents/1628/revoke/abc'],
  ['GET', '/agents/1628/allowance'],
  ['PUT', '/agents/1628/allowance'],
  ['POST', '/agents/1628/chat'],
  ['GET', '/agents/1628/chat/abc'],
  ['GET', '/agents/1628/chat/history'],
  ['GET', '/children'],
  ['GET', '/agents/1628/pin'],
  ['PUT', '/agents/1628/pin'],
  ['DELETE', '/agents/1628/pin'],
  ['POST', '/agents/1628/pin/check'],
  ['DELETE', '/agents/1628/chat/history'],
  ['GET', '/chat/mode'],
  ['GET', '/treasury'],
  ['POST', '/treasury/payout'],
  ['GET', '/treasury/payouts/abc'],
  ['GET', '/goals'],
  ['POST', '/goals'],
  ['GET', '/goals/jobs/abc'],
  ['POST', '/goals/g1/contribute'],
  ['POST', '/goals/g1/payout'],
  ['POST', '/goals/g1/cancel'],
  ['POST', '/agents/1628/goals/g1/contribute'],
  ['GET', '/lessons'],
  ['GET', '/lessons/overview'],
  ['GET', '/lessons/needs-wants'],
  ['PUT', '/lessons/needs-wants'],
  ['POST', '/agents/1628/lessons/needs-wants/complete'],
  ['GET', '/agents/1628/lessons/needs-wants/completions/abc'],
  ['GET', '/proof/status'],
  ['GET', '/proof/jobs/abc'],
  ['POST', '/proof/apply'],
  ['POST', '/proof/dev-attest'],
  ['POST', '/proof/request'],
  ['POST', '/proof/verify'],
  ['GET', '/agents/1628/evm'],
  ['POST', '/agents/1628/evm/link'],
  ['GET', '/agents/1628/evm/link/abc'],
  ['GET', '/evm/not-an-address'],
  // Families: sign-in is called by the web server with the key; the rest carry the family header it sets.
  ['POST', '/auth/verify-signature'],
  ['GET', '/auth/verify-signature'],
  ['GET', '/families/me'],
  ['GET', '/wallet/pending'],
  ['POST', '/wallet/pending/3f0c'],
  ['POST', '/wallet/pending/3f0c/extra'],
  // The family shop's own management routes sit next to its public storefront.
  ['GET', '/familyshop/manage'],
  ['POST', '/familyshop/items'],
  ['PUT', '/familyshop/items/sticker-pack'],
  ['DELETE', '/familyshop/items/sticker-pack'],
  ['POST', '/familyshop/orders/abc/fulfilled'],
  // Wrong method on a public path.
  ['POST', '/health'],
  ['POST', '/badge/1628'],
  ['POST', '/shops/outside/items'],
  // Look-alikes and path tricks.
  ['GET', '/badge'],
  ['GET', '/badge/1628/extra'],
  ['GET', '/familyshop/items/a/b'],
  ['GET', '/shops/outside/items/extra'],
  ['GET', '/shops/items'],
  ['POST', '/shops/family/items'],
  ['POST', '/familyshop/items/sticker-pack'],
  ['GET', '/facilitator'],
  ['GET', '/facilitator/../family'],
  ['GET', '/facilitator/%2e%2e/family'],
  ['GET', '/facilitator//family'],
  ['GET', '/badge/..'],
  ['GET', '/healthz'],
  ['GET', '/'],
  ['GET', '/unknown'],
];

describe('which routes need the key', () => {
  it.each(PUBLIC)('%s %s is public', (method, path) => {
    expect(isPublicRoute(method, path)).toBe(true);
  });

  it.each(PROTECTED)('%s %s needs the key', (method, path) => {
    expect(isPublicRoute(method, path)).toBe(false);
  });
});

describe('the key check', () => {
  it('lets everything through when no key is configured', () => {
    for (const [method, path] of [...PUBLIC, ...PROTECTED]) expect(allowed(undefined, method, path, {})).toBe(true);
  });

  it('refuses a protected route with no key, a wrong key, or a key that only starts right', () => {
    expect(allowed(KEY, 'GET', '/family', {})).toBe(false);
    expect(allowed(KEY, 'GET', '/family', { [API_KEY_HEADER]: 'wrong' })).toBe(false);
    expect(allowed(KEY, 'GET', '/family', { [API_KEY_HEADER]: KEY.slice(0, -1) })).toBe(false);
    expect(allowed(KEY, 'GET', '/family', { [API_KEY_HEADER]: `${KEY}k` })).toBe(false);
    expect(allowed(KEY, 'GET', '/family', { [API_KEY_HEADER]: '' })).toBe(false);
    expect(allowed(KEY, 'GET', '/family', { [API_KEY_HEADER]: [KEY, KEY] })).toBe(false);
  });

  it('accepts the key in either header', () => {
    expect(allowed(KEY, 'POST', '/agents/1628/buy', { [API_KEY_HEADER]: KEY })).toBe(true);
    expect(allowed(KEY, 'POST', '/agents/1628/buy', { authorization: `Bearer ${KEY}` })).toBe(true);
    expect(allowed(KEY, 'POST', '/agents/1628/buy', { authorization: `Basic ${KEY}` })).toBe(false);
  });

  it('reads the key from a request', () => {
    expect(keyFrom({})).toBeUndefined();
    expect(keyFrom({ [API_KEY_HEADER]: 'a' })).toBe('a');
    expect(keyFrom({ authorization: 'Bearer b' })).toBe('b');
    expect(keyFrom({ authorization: 'Bearer ' })).toBeUndefined();
  });

  it('compares secrets of any length', () => {
    expect(sameSecret('abc', 'abc')).toBe(true);
    expect(sameSecret('abc', 'abd')).toBe(false);
    expect(sameSecret('abc', 'abcd')).toBe(false);
    expect(sameSecret('', 'abc')).toBe(false);
  });
});

describe('the guard in front of an Express app', () => {
  const start = (env: NodeJS.ProcessEnv) => {
    const app = express();
    app.use(apiKeyGuard(env));
    app.all('/{*any}', (_req, res) => void res.json({ ok: true }));
    const server = app.listen(0);
    return { server, base: () => `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
  };
  const locked = start({ JB_API_KEY: KEY, VITEST: '1', PORT: '1' });
  const open = start({ VITEST: '1' });
  beforeAll(async () => {
    await Promise.all([locked, open].map((s) => new Promise((done) => (s.server.listening ? done(null) : s.server.once('listening', done)))));
  });
  afterAll(() => {
    locked.server.close();
    open.server.close();
  });

  it('answers 401 with a JSON error on a protected route and 200 on a public one', async () => {
    const refused = await fetch(`${locked.base()}/family`);
    expect(refused.status).toBe(401);
    expect(await refused.json()).toEqual({ error: 'api_key_required' });
    expect((await fetch(`${locked.base()}/agents/1628/buy`, { method: 'POST' })).status).toBe(401);
    expect((await fetch(`${locked.base()}/health`)).status).toBe(200);
    expect((await fetch(`${locked.base()}/badge/1628`)).status).toBe(200);
    expect((await fetch(`${locked.base()}/facilitator/settle`, { method: 'POST' })).status).toBe(200);
  });

  it('ignores a query string when deciding, and lets the key in', async () => {
    // Naming a family on the public family-shop routes does not open anything else.
    expect((await fetch(`${locked.base()}/familyshop/items?family=demo`)).status).toBe(200);
    expect((await fetch(`${locked.base()}/shops/family/items?family=demo`)).status).toBe(200);
    expect((await fetch(`${locked.base()}/family?family=demo`)).status).toBe(401);
    expect((await fetch(`${locked.base()}/families/me?family=demo`)).status).toBe(401);
    expect((await fetch(`${locked.base()}/wallet/pending`)).status).toBe(401);
    expect((await fetch(`${locked.base()}/auth/verify-signature`, { method: 'POST' })).status).toBe(401);
    expect((await fetch(`${locked.base()}/family?x=/health`)).status).toBe(401);
    expect((await fetch(`${locked.base()}/Family`)).status).toBe(401);
    expect((await fetch(`${locked.base()}/family`, { headers: { [API_KEY_HEADER]: KEY } })).status).toBe(200);
    expect((await fetch(`${locked.base()}/family`, { headers: { [API_KEY_HEADER]: 'nope' } })).status).toBe(401);
  });

  it('leaves everything open when no key is set', async () => {
    expect((await fetch(`${open.base()}/family`)).status).toBe(200);
    expect((await fetch(`${open.base()}/agents/1628/buy`, { method: 'POST' })).status).toBe(200);
  });
});
