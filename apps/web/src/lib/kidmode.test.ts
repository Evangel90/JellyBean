import { describe, expect, it } from 'vitest';
import { KID_SECONDS, childMayCall, issueKid, kidOf, safeKidNext } from './kidmode';

const env = { JB_SESSION_SECRET: 's'.repeat(32) } as unknown as NodeJS.ProcessEnv;
const now = 1_800_000_000_000;

const parent = '3EcgTXLDjBFZqMjwFHAMFijNdzyTsykNXZn8H5mNhsVgc8Wsm6';
const other = '4S9DjnQ5nt33uzUNqoAezD42z4oRR4KQ82cGYHJBMmSBZqx8Mz';

describe('the child session', () => {
  it('names the child it was issued for, until it expires', () => {
    for (const family of ['demo', parent]) {
      const value = issueKid('1645', family, now, env);
      expect(kidOf(value, family, now + 1000, env)).toBe('1645');
      expect(kidOf(value, family, now + KID_SECONDS * 1000 + 1, env)).toBeNull();
    }
  });

  it('is absent when the browser is signed in as another family, or as none', () => {
    const mine = issueKid('1645', parent, now, env);
    expect(kidOf(mine, other, now, env)).toBeNull();
    expect(kidOf(mine, 'demo', now, env)).toBeNull();
    expect(kidOf(mine, null, now, env)).toBeNull();
    expect(kidOf(issueKid('1645', 'demo', now, env), parent, now, env)).toBeNull();
  });

  it('refuses a changed child, a changed family, a changed expiry, another secret and junk', () => {
    const value = issueKid('1645', parent, now, env);
    const [v, , family, expiry, mac] = value.split('.');
    expect(kidOf(`${v}.1628.${family}.${expiry}.${mac}`, parent, now, env)).toBeNull();
    // Rewriting the family in the cookie to match the session does not make it valid.
    expect(kidOf(`${v}.1645.${other}.${expiry}.${mac}`, other, now, env)).toBeNull();
    expect(kidOf(`${v}.1645.demo.${expiry}.${mac}`, 'demo', now, env)).toBeNull();
    expect(kidOf(`${v}.1645.${family}.${Number(expiry) + 5}.${mac}`, parent, now, env)).toBeNull();
    expect(kidOf(value, parent, now, { JB_SESSION_SECRET: 'x'.repeat(32) } as unknown as NodeJS.ProcessEnv)).toBeNull();
    // The old format, which named no family.
    expect(kidOf(`k1.1645.${expiry}.${mac}`, 'demo', now, env)).toBeNull();
    for (const junk of [undefined, '', 'k2.1645', 'v1.1645.demo.1.x', `${value}.extra`, 'x'.repeat(300)]) expect(kidOf(junk, parent, now, env)).toBeNull();
  });
});

describe('what a device in child mode may call', () => {
  const may = (method: string, path: string, agent: string | null = null) => childMayCall(method, path.split('/').filter(Boolean), agent, '1645');

  it('allows what the child pages need, for that child', () => {
    for (const [method, path, agent] of [
      ['GET', '/agents/1645'],
      ['POST', '/agents/1645/chat'],
      ['GET', '/agents/1645/chat/abc'],
      ['GET', '/agents/1645/chat/history'],
      ['DELETE', '/agents/1645/chat/history'],
      ['POST', '/agents/1645/buy'],
      ['GET', '/agents/1645/purchases/abc'],
      ['POST', '/agents/1645/lessons/earning/complete'],
      ['GET', '/agents/1645/lessons/earning/completions/abc'],
      ['POST', '/agents/1645/goals/g1/contribute'],
      ['GET', '/lessons', '1645'],
      ['GET', '/lessons/earning', '1645'],
      ['GET', '/goals', '1645'],
      ['GET', '/goals/jobs/abc'],
      ['GET', '/shops/family/items'],
      ['GET', '/familyshop/items/sticker-pack'],
      ['GET', '/chat/mode'],
      ['GET', '/badge/1645'],
      ['GET', '/children'],
      ['GET', '/health'],
    ] as [string, string, string?][]) expect(may(method, path, agent ?? null), `${method} ${path}`).toBe(true);
  });

  it('refuses a sibling, the parent actions and everything else', () => {
    for (const [method, path, agent] of [
      ['GET', '/agents/1628'],
      ['POST', '/agents/1628/buy'],
      ['POST', '/agents/1628/chat'],
      ['GET', '/agents/1628/chat/history'],
      ['GET', '/lessons', '1628'],
      ['GET', '/lessons'],
      ['GET', '/goals', '1628'],
      ['GET', '/goals'],
      ['POST', '/agents/1645/rules'],
      ['POST', '/agents/1645/topup'],
      ['POST', '/agents/1645/revoke'],
      ['PUT', '/agents/1645/allowance'],
      ['GET', '/agents/1645/pin'],
      ['PUT', '/agents/1645/pin'],
      ['DELETE', '/agents/1645/pin'],
      ['POST', '/agents/1645/pin/check'],
      ['POST', '/agents/1645/evm/link'],
      ['DELETE', '/agents/1645'],
      ['POST', '/agents'],
      ['GET', '/family'],
      ['GET', '/treasury'],
      ['POST', '/treasury/payout'],
      ['POST', '/goals'],
      ['POST', '/goals/g1/payout'],
      ['PUT', '/lessons/earning', '1645'],
      ['GET', '/proof/status'],
      ['POST', '/proof/apply'],
      ['POST', '/familyshop/items'],
      ['GET', '/familyshop/manage'],
      ['GET', '/unknown'],
    ] as [string, string, string?][]) expect(may(method, path, agent ?? null), `${method} ${path}`).toBe(false);
  });
});

describe('where a child may be sent after signing in', () => {
  it('keeps to the child pages', () => {
    expect(safeKidNext('/kid')).toBe('/kid');
    expect(safeKidNext('/kid/lesson?lesson=earning&agent=1645')).toBe('/kid/lesson?lesson=earning&agent=1645');
    for (const bad of ['/parent', '//evil.example', 'https://evil.example', '/kid/../parent', '/kid/who', '/kidnap', 5, undefined]) expect(safeKidNext(bad)).toBeNull();
  });
});
