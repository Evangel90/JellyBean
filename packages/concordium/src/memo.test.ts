import { describe, expect, it } from 'vitest';
import { MAX_MEMO_BYTES, decodeMemo, encodeMemo, memoFromSummary, type JellyMemo } from './memo.ts';

const hexOf = (memo: JellyMemo) => Buffer.from(encodeMemo(memo).data).toString('hex');
const MERCHANT = '4WjH8FnRjQgFRrzw45akx3XxtBAnD3x49574HB3yM5EZTvrifB';

describe('memo', () => {
  it('round-trips a purchase memo', () => {
    const memo: JellyMemo = { v: 1, t: 'buy', a: '1628', i: 'book-001' };
    expect(decodeMemo(hexOf(memo))).toEqual(memo);
  });

  it('round-trips a refusal memo with its reason and merchant', () => {
    const memo: JellyMemo = { v: 1, t: 'refused', a: '1628', i: 'game-13', r: 'age_gate', m: MERCHANT };
    expect(decodeMemo(hexOf(memo))).toEqual(memo);
  });

  it('round-trips non-ASCII text', () => {
    const memo: JellyMemo = { v: 1, t: 'earn', a: '1', i: 'leçon-é' };
    expect(decodeMemo(hexOf(memo))).toEqual(memo);
  });

  it('fits the largest refusal the API accepts: 64-character item id, longest reason, 20-digit token id, merchant address', () => {
    const memo: JellyMemo = { v: 1, t: 'refused', a: '9'.repeat(20), i: 'x'.repeat(64), r: 'settlement_failed', m: MERCHANT };
    const bytes = encodeMemo(memo).data.byteLength;
    expect(bytes).toBeLessThanOrEqual(MAX_MEMO_BYTES);
    expect(decodeMemo(hexOf(memo))).toEqual(memo);
  });

  it('accepts exactly 256 bytes and rejects 257', () => {
    const base = Buffer.byteLength(JSON.stringify({ v: 1, t: 'buy', a: '1', i: '' }));
    const at = (bytes: number): JellyMemo => ({ v: 1, t: 'buy', a: '1', i: 'x'.repeat(bytes - base) });
    expect(encodeMemo(at(MAX_MEMO_BYTES)).data.byteLength).toBe(256);
    expect(() => encodeMemo(at(MAX_MEMO_BYTES + 1))).toThrow(/257 bytes, max 256/);
  });

  it('counts bytes, not characters', () => {
    const base = Buffer.byteLength(JSON.stringify({ v: 1, t: 'buy', a: '1', i: '' }));
    // 'é' is one character and two bytes.
    const memo: JellyMemo = { v: 1, t: 'buy', a: '1', i: 'é'.repeat((MAX_MEMO_BYTES - base) / 2 + 1) };
    expect(JSON.stringify(memo).length).toBeLessThan(MAX_MEMO_BYTES);
    expect(() => encodeMemo(memo)).toThrow(/max 256/);
  });

  it('ignores data that is not a JellyBean memo', () => {
    expect(decodeMemo('')).toBeUndefined();
    expect(decodeMemo('zz')).toBeUndefined();
    expect(decodeMemo(Buffer.from('hello').toString('hex'))).toBeUndefined();
    expect(decodeMemo(Buffer.from('null').toString('hex'))).toBeUndefined();
    expect(decodeMemo(Buffer.from(JSON.stringify({ v: 2, t: 'buy', a: '1' })).toString('hex'))).toBeUndefined();
    expect(decodeMemo(Buffer.from(JSON.stringify({ v: 1, a: '1' })).toString('hex'))).toBeUndefined();
  });

  it('reads a memo from a transfer summary and from a data-only record', () => {
    const memo: JellyMemo = { v: 1, t: 'refused', a: '1628', i: 'game-13', r: 'age_gate' };
    expect(memoFromSummary({ memo: { memo: hexOf(memo) } })).toEqual(memo);
    expect(memoFromSummary({ dataRegistered: { data: hexOf(memo) } })).toEqual(memo);
    expect(memoFromSummary({})).toBeUndefined();
    expect(memoFromSummary(undefined)).toBeUndefined();
  });
});
