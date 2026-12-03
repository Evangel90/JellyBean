import { describe, expect, it } from 'vitest';
import { CHALLENGE_SECONDS, checkChallenge, makeChallenge } from './walletsignin';

const env = { JB_SESSION_SECRET: 's'.repeat(32) } as unknown as NodeJS.ProcessEnv;
const now = 1_800_000_000_000;
const parent = '3EcgTXLDjBFZqMjwFHAMFijNdzyTsykNXZn8H5mNhsVgc8Wsm6';
const other = '4S9DjnQ5nt33uzUNqoAezD42z4oRR4KQ82cGYHJBMmSBZqx8Mz';

describe('the wallet sign-in challenge', () => {
  it('says who, where and until when, in words a person can read', () => {
    const { message } = makeChallenge(parent, 'https://jellybean.example', now, env);
    expect(message).toContain('JellyBean sign-in');
    expect(message).toContain(`Account: ${parent}`);
    expect(message).toContain('Site: https://jellybean.example');
    expect(message).toMatch(/Nonce: [0-9a-f]{32}/);
    expect(message).toContain(`Expires: ${new Date(now + CHALLENGE_SECONDS * 1000).toISOString()}`);
    // The API refuses longer messages.
    expect(message.length).toBeLessThan(600);
  });

  it('is different every time', () => {
    expect(makeChallenge(parent, 'http://localhost:3000', now, env).message).not.toBe(makeChallenge(parent, 'http://localhost:3000', now, env).message);
  });

  it('is accepted for its own account until it expires', () => {
    const { message, token } = makeChallenge(parent, 'http://localhost:3000', now, env);
    expect(checkChallenge(parent, message, token, now + 1000, env)).toBe('ok');
    expect(checkChallenge(parent, message, token, now + CHALLENGE_SECONDS * 1000 + 1, env)).toBe('expired');
  });

  it('is refused for another account, with a changed text, another secret or junk', () => {
    const { message, token } = makeChallenge(parent, 'http://localhost:3000', now, env);
    expect(checkChallenge(other, message, token, now, env)).toBe('invalid');
    expect(checkChallenge(other, message.replace(parent, other), token, now, env)).toBe('invalid');
    expect(checkChallenge(parent, message.replace(/Expires: .*/, 'Expires: 2099-01-01T00:00:00.000Z'), token, now, env)).toBe('invalid');
    expect(checkChallenge(parent, message, token, now, { JB_SESSION_SECRET: 'x'.repeat(32) } as unknown as NodeJS.ProcessEnv)).toBe('invalid');
    expect(checkChallenge(parent, message, 'nope', now, env)).toBe('invalid');
    expect(checkChallenge('demo', message, token, now, env)).toBe('invalid');
    expect(checkChallenge(parent, undefined, token, now, env)).toBe('invalid');
    expect(checkChallenge(parent, 'x'.repeat(700), token, now, env)).toBe('invalid');
  });
});
