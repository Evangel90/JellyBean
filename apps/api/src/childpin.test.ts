import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LOCK_MS, MAX_WRONG, pinStore } from './childpin.ts';

const fresh = () => {
  const file = join(mkdtempSync(join(tmpdir(), 'jb-pin-')), 'pins.json');
  return { file, pins: pinStore(file) };
};

describe("a child's PIN", () => {
  it('lets a child with no PIN in, and says no PIN is set', () => {
    const { pins } = fresh();
    expect(pins.status('1')).toEqual({ set: false, setAt: null });
    expect(pins.check('1', undefined)).toEqual({ ok: true, pinSet: false });
  });

  it('accepts the right PIN and refuses a wrong, short or non-text one', () => {
    const { pins } = fresh();
    pins.set('1', '4821');
    expect(pins.status('1').set).toBe(true);
    expect(pins.check('1', '4821')).toEqual({ ok: true, pinSet: true });
    expect(pins.check('1', '4822')).toMatchObject({ ok: false, error: 'wrong_pin' });
    expect(pins.check('1', '482')).toMatchObject({ ok: false, error: 'wrong_pin' });
    expect(pins.check('1', 4821)).toMatchObject({ ok: false, error: 'wrong_pin' });
    expect(pins.check('1', undefined)).toMatchObject({ ok: false, error: 'wrong_pin' });
  });

  it('never stores the PIN itself', () => {
    const { pins, file } = fresh();
    pins.set('1', '4821');
    expect(readFileSync(file, 'utf8')).not.toContain('4821');
  });

  it('keeps each child separate', () => {
    const { pins } = fresh();
    pins.set('1', '1111');
    pins.set('2', '2222');
    expect(pins.check('2', '1111')).toMatchObject({ ok: false });
    expect(pins.check('2', '2222')).toMatchObject({ ok: true });
  });

  it('locks after five wrong tries, even for the right PIN, and opens again after ten minutes', () => {
    const { pins } = fresh();
    pins.set('1', '4821');
    const t0 = 1_000_000;
    for (let i = 0; i < MAX_WRONG; i++) expect(pins.check('1', '0000', t0 + i)).toMatchObject({ error: 'wrong_pin', triesLeft: MAX_WRONG - 1 - i });
    expect(pins.check('1', '4821', t0 + 10)).toMatchObject({ ok: false, error: 'locked' });
    expect(pins.check('1', '4821', t0 + LOCK_MS + 10)).toEqual({ ok: true, pinSet: true });
  });

  it('a right PIN clears the count, and so does the parent changing or removing it', () => {
    const { pins } = fresh();
    pins.set('1', '4821');
    for (let i = 0; i < MAX_WRONG - 1; i++) pins.check('1', '0000');
    expect(pins.check('1', '4821')).toMatchObject({ ok: true });
    for (let i = 0; i < MAX_WRONG; i++) pins.check('1', '0000');
    expect(pins.check('1', '4821')).toMatchObject({ error: 'locked' });
    pins.set('1', '9999');
    expect(pins.check('1', '9999')).toMatchObject({ ok: true });
    pins.remove('1');
    expect(pins.check('1', 'anything')).toEqual({ ok: true, pinSet: false });
  });
});
