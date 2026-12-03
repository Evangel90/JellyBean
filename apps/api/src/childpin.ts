// A PIN for each child, so a child opens only their own agent on a shared device.
// The parent sets, changes and removes it. Only a salted hash is kept, in a JSON file next to the
// rest of the family's state; nothing about it goes on chain. Wrong tries are counted per child.
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Router } from 'express';
import { SECRETS_DIR, account, registry } from '@jellybean/concordium';
import { cached, profileOf } from './family.ts';
import { fail } from './shared.ts';

interface StoredPin {
  salt: string;
  hash: string;
  setAt: string;
}

export const PIN_PATTERN = /^\d{4}$/;
export const MAX_WRONG = 5;
export const LOCK_MS = 10 * 60_000;

const hashOf = (pin: string, salt: string) => scryptSync(pin, Buffer.from(salt, 'hex'), 32);

export function pinStore(file = join(SECRETS_DIR, 'child-pins.json')) {
  const read = (): Record<string, StoredPin> => {
    if (!existsSync(file)) return {};
    try {
      return JSON.parse(readFileSync(file, 'utf8')) as Record<string, StoredPin>;
    } catch {
      return {};
    }
  };
  const write = (all: Record<string, StoredPin>) => {
    const tmp = `${file}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(all, null, 2), { mode: 0o600 });
    renameSync(tmp, file);
  };
  const wrong = new Map<string, number[]>(); // times of recent wrong tries, per child

  return {
    status(tokenId: string): { set: boolean; setAt: string | null } {
      const pin = read()[tokenId];
      return { set: Boolean(pin), setAt: pin?.setAt ?? null };
    },
    set(tokenId: string, pin: string): void {
      const salt = randomBytes(16).toString('hex');
      write({ ...read(), [tokenId]: { salt, hash: hashOf(pin, salt).toString('hex'), setAt: new Date().toISOString() } });
      wrong.delete(tokenId); // a new PIN starts with a clean count
    },
    remove(tokenId: string): void {
      const all = read();
      delete all[tokenId];
      write(all);
      wrong.delete(tokenId);
    },
    /** Checks a try. A child with no PIN is let in. */
    check(tokenId: string, pin: unknown, now = Date.now()): { ok: true; pinSet: boolean } | { ok: false; error: 'wrong_pin'; triesLeft: number } | { ok: false; error: 'locked'; retryAfterSeconds: number } {
      const stored = read()[tokenId];
      if (!stored) return { ok: true, pinSet: false };
      const recent = (wrong.get(tokenId) ?? []).filter((at) => now - at < LOCK_MS);
      if (recent.length >= MAX_WRONG) return { ok: false, error: 'locked', retryAfterSeconds: Math.ceil((recent[recent.length - MAX_WRONG]! + LOCK_MS - now) / 1000) };
      const right = typeof pin === 'string' && PIN_PATTERN.test(pin) && timingSafeEqual(hashOf(pin, stored.salt), Buffer.from(stored.hash, 'hex'));
      if (right) {
        wrong.delete(tokenId);
        return { ok: true, pinSet: true };
      }
      recent.push(now);
      wrong.set(tokenId, recent);
      return { ok: false, error: 'wrong_pin', triesLeft: MAX_WRONG - recent.length };
    },
  };
}

export function childPinRoutes() {
  const router = Router();
  const parent = account('parent');
  const pins = pinStore();
  const valid = (id: string | undefined): id is string => typeof id === 'string' && /^\d{1,12}$/.test(id);

  const owned = async () =>
    (await cached('owned', () => registry<{ agents: { token_id: string | number; status: string }[] }>('agents_by_owner', { owner_account: parent.address }))).agents ?? [];

  // The children on this family's "who is here?" screen: a first name, a bean and whether a PIN is set.
  router.get('/children', async (_req, res) => {
    try {
      const children = (await owned())
        .filter((a) => a.status === 'Active')
        .map((a) => String(a.token_id))
        .map((tokenId) => ({ tokenId, profile: profileOf(tokenId), pinSet: pins.status(tokenId).set }))
        .filter((c) => c.profile);
      res.json({ children });
    } catch (err) {
      fail(res, err);
    }
  });

  router.get('/agents/:tokenId/pin', (req, res) => {
    if (!valid(req.params.tokenId)) return void res.status(400).json({ error: 'invalid_token_id' });
    res.json(pins.status(req.params.tokenId));
  });

  // The parent sets or changes the PIN. Four digits.
  router.put('/agents/:tokenId/pin', async (req, res) => {
    const tokenId = req.params.tokenId;
    if (!valid(tokenId)) return void res.status(400).json({ error: 'invalid_token_id' });
    const pin = (req.body as { pin?: unknown } | undefined)?.pin;
    if (typeof pin !== 'string' || !PIN_PATTERN.test(pin)) return void res.status(400).json({ error: 'pin_must_be_four_digits' });
    try {
      if (!(await owned()).some((a) => String(a.token_id) === tokenId)) return void res.status(404).json({ error: 'not_your_agent' });
      pins.set(tokenId, pin);
      res.json(pins.status(tokenId));
    } catch (err) {
      fail(res, err);
    }
  });

  router.delete('/agents/:tokenId/pin', (req, res) => {
    if (!valid(req.params.tokenId)) return void res.status(400).json({ error: 'invalid_token_id' });
    pins.remove(req.params.tokenId);
    res.json(pins.status(req.params.tokenId));
  });

  // One try at the PIN. Five wrong tries lock that child for ten minutes.
  router.post('/agents/:tokenId/pin/check', (req, res) => {
    if (!valid(req.params.tokenId)) return void res.status(400).json({ error: 'invalid_token_id' });
    const result = pins.check(req.params.tokenId, (req.body as { pin?: unknown } | undefined)?.pin);
    if (result.ok) return void res.json(result);
    res.status(result.error === 'locked' ? 429 : 401).json(result);
  });

  return router;
}
