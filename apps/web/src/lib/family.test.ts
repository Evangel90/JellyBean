import { describe, expect, it } from 'vitest';
import { DEMO_FAMILY, FAMILY_SECONDS, familyOf, familySession, isAddress, isSandbox, issueFamily, newSandbox } from './family';
import { gate, issueSession } from './session';

const env = { JB_SESSION_SECRET: 's'.repeat(32) } as unknown as NodeJS.ProcessEnv;
const now = 1_800_000_000_000;
const parent = '3EcgTXLDjBFZqMjwFHAMFijNdzyTsykNXZn8H5mNhsVgc8Wsm6';
const other = '4S9DjnQ5nt33uzUNqoAezD42z4oRR4KQ82cGYHJBMmSBZqx8Mz';

describe('the family session', () => {
  it('names the family it was issued for, until it expires', () => {
    for (const id of [DEMO_FAMILY, parent]) {
      const value = issueFamily(id, now, env);
      expect(familyOf(value, now + 1000, env)).toBe(id);
      expect(familyOf(value, now + FAMILY_SECONDS * 1000 + 1, env)).toBeNull();
    }
  });

  it('refuses a changed family, a changed expiry, another secret and junk', () => {
    const value = issueFamily(parent, now, env);
    const [v, , expiry, mac] = value.split('.');
    expect(familyOf(`${v}.${other}.${expiry}.${mac}`, now, env)).toBeNull();
    expect(familyOf(`${v}.demo.${expiry}.${mac}`, now, env)).toBeNull();
    expect(familyOf(`${v}.${parent}.${Number(expiry) + 5}.${mac}`, now, env)).toBeNull();
    expect(familyOf(value, now, { JB_SESSION_SECRET: 'x'.repeat(32) } as unknown as NodeJS.ProcessEnv)).toBeNull();
    for (const junk of [undefined, '', 'f1.demo', `k1.${parent}.1.x`, `${value}.extra`, 'x'.repeat(300)]) expect(familyOf(junk, now, env)).toBeNull();
  });

  it('is only ever issued for the demo or an account address', () => {
    expect(() => issueFamily('someone', now, env)).toThrow();
    expect(() => issueFamily(`${parent}.x`, now, env)).toThrow();
    expect(isAddress(parent)).toBe(true);
    for (const bad of ['demo', '', parent.slice(1), `${parent}1`, parent.replace('3', '0'), 5, null]) expect(isAddress(bad)).toBe(false);
  });

  it('does not accept a child cookie key or a cookie signed for another purpose', () => {
    // Same secret, different purpose: the family key is its own.
    const value = issueFamily(DEMO_FAMILY, now, env);
    const [v, id, expiry] = value.split('.');
    expect(familyOf(`${v}.${id}.${expiry}.AAAA`, now, env)).toBeNull();
  });
});

describe('who may act as a family', () => {
  const secret = 'a-long-enough-session-secret';
  const withPasscode = gate({ JB_FAMILY_PASSCODE: 'beans', JB_SESSION_SECRET: secret } as unknown as NodeJS.ProcessEnv);
  const noPasscode = gate({} as unknown as NodeJS.ProcessEnv);
  const passcodeSession = withPasscode.on && withPasscode.ready ? issueSession(withPasscode.key) : '';

  it('lets the demo in without a passcode only where none is set', () => {
    const demo = issueFamily(DEMO_FAMILY);
    expect(familySession(demo, undefined, noPasscode)).toBe(DEMO_FAMILY);
    expect(familySession(demo, undefined, withPasscode)).toBeNull();
    expect(familySession(demo, 'v1.1.x', withPasscode)).toBeNull();
    expect(familySession(demo, passcodeSession, withPasscode)).toBe(DEMO_FAMILY);
  });

  it('never asks a wallet family for the passcode, and lets nobody in without a family', () => {
    const mine = issueFamily(parent);
    expect(familySession(mine, undefined, withPasscode)).toBe(parent);
    expect(familySession(mine, undefined, noPasscode)).toBe(parent);
    // The passcode alone names no family.
    expect(familySession(undefined, passcodeSession, withPasscode)).toBeNull();
    expect(familySession(undefined, undefined, noPasscode)).toBeNull();
  });

  it('lets a demo sandbox in without the passcode, and only a well-formed one', () => {
    const id = newSandbox();
    expect(isSandbox(id)).toBe(true);
    expect(newSandbox()).not.toBe(id);
    const sandbox = issueFamily(id);
    expect(familySession(sandbox, undefined, withPasscode)).toBe(id);
    // With no passcode there are no sandboxes: the demo is the live family.
    expect(familySession(sandbox, undefined, noPasscode)).toBeNull();
    for (const bad of ['sb-', 'sb-XYZ', `${id}0`, `sb-${'g'.repeat(24)}`, 'demo', parent]) expect(isSandbox(bad)).toBe(false);
    expect(() => issueFamily('sb-123')).toThrow();
    // A sandbox cookie cannot be turned into the live demo family.
    const [v, , expiry, mac] = sandbox.split('.');
    expect(familyOf(`${v}.demo.${expiry}.${mac}`)).toBeNull();
  });
});
