import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { signRaw, verifyRaw } from './registry.ts';
import { REFUSAL_MAX_AGE_SECONDS, REFUSAL_MAX_FUTURE_SECONDS, refusalMessage, signRefusal, verifyRefusal, type RefusalReport } from './refusal.ts';

/** A throwaway ed25519 key pair as raw hex, the form Concordium accounts use. */
function keyPair() {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
  return {
    signingKey: privateKey.export({ format: 'der', type: 'pkcs8' }).subarray(-32).toString('hex'),
    verifyKey: publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('hex'),
  };
}

const MERCHANT = '4WjH8FnRjQgFRrzw45akx3XxtBAnD3x49574HB3yM5EZTvrifB';
const OTHER = '4dpPfYsHApew3epYxJNdfPAnDJPgEAwnG3baWwouipvEV41obC';
const NOW = 1_796_212_774;
const merchant = keyPair();
const signer = { address: MERCHANT, signingKey: merchant.signingKey };
const fields = { tokenId: '1628', itemId: 'game-13', reason: 'age_gate' };
const good = (): RefusalReport => signRefusal(signer, fields, NOW);

describe('verifyRaw', () => {
  const message = Buffer.from('hello');
  const signature = signRaw(merchant.signingKey, message);

  it('accepts a signature made by signRaw with the matching key', () => {
    expect(verifyRaw(merchant.verifyKey, message, signature)).toBe(true);
  });
  it('rejects another message, another key and a changed signature', () => {
    expect(verifyRaw(merchant.verifyKey, Buffer.from('hellp'), signature)).toBe(false);
    expect(verifyRaw(keyPair().verifyKey, message, signature)).toBe(false);
    const flipped = (signature[0] === '0' ? '1' : '0') + signature.slice(1);
    expect(verifyRaw(merchant.verifyKey, message, flipped)).toBe(false);
  });
  it('returns false, not an error, for malformed input', () => {
    expect(verifyRaw('', message, signature)).toBe(false);
    expect(verifyRaw('not-hex', message, signature)).toBe(false);
    expect(verifyRaw(merchant.verifyKey, message, '')).toBe(false);
    expect(verifyRaw(merchant.verifyKey, message, signature.slice(2))).toBe(false);
  });
});

describe('refusal reports', () => {
  it('signs the documented canonical message', () => {
    const report = good();
    expect(refusalMessage(report)).toBe(`jellybean-refusal:v1:1628:game-13:age_gate:${MERCHANT}:${NOW}`);
    expect(report).toMatchObject({ ...fields, merchant: MERCHANT, timestamp: NOW });
    expect(verifyRaw(merchant.verifyKey, Buffer.from(refusalMessage(report)), report.signature)).toBe(true);
  });

  it('accepts a fresh report signed by the merchant account key', () => {
    expect(verifyRefusal(good(), [merchant.verifyKey], NOW)).toBe('ok');
  });

  it('accepts when any one of the account keys matches', () => {
    expect(verifyRefusal(good(), [keyPair().verifyKey, merchant.verifyKey], NOW)).toBe('ok');
  });

  it('rejects a report signed by a different key, or checked against no keys', () => {
    expect(verifyRefusal(good(), [keyPair().verifyKey], NOW)).toBe('bad_signature');
    expect(verifyRefusal(good(), [], NOW)).toBe('bad_signature');
  });

  it.each<[string, Partial<RefusalReport>]>([
    ['token id', { tokenId: '1629' }],
    ['item id', { itemId: 'book-001' }],
    ['reason', { reason: 'paused' }],
    ['merchant', { merchant: OTHER }],
    ['timestamp', { timestamp: NOW + 1 }],
  ])('rejects a report whose %s was changed after signing', (_name, change) => {
    expect(verifyRefusal({ ...good(), ...change }, [merchant.verifyKey], NOW)).toBe('bad_signature');
  });

  it('rejects a tampered signature', () => {
    const report = good();
    const signature = report.signature.slice(0, -1) + (report.signature.endsWith('0') ? '1' : '0');
    expect(verifyRefusal({ ...report, signature }, [merchant.verifyKey], NOW)).toBe('bad_signature');
  });

  it('accepts a report up to 5 minutes old and rejects an older one', () => {
    const report = good();
    expect(REFUSAL_MAX_AGE_SECONDS).toBe(300);
    expect(verifyRefusal(report, [merchant.verifyKey], NOW + 300)).toBe('ok');
    expect(verifyRefusal(report, [merchant.verifyKey], NOW + 301)).toBe('stale');
  });

  it('rejects a report dated too far in the future', () => {
    const report = good();
    expect(verifyRefusal(report, [merchant.verifyKey], NOW - REFUSAL_MAX_FUTURE_SECONDS)).toBe('ok');
    expect(verifyRefusal(report, [merchant.verifyKey], NOW - REFUSAL_MAX_FUTURE_SECONDS - 1)).toBe('stale');
  });

  it('reports staleness even when the signature is also wrong', () => {
    expect(verifyRefusal(good(), [], NOW + 301)).toBe('stale');
  });

  it('rejects malformed reports', () => {
    const report = good();
    const cases: Partial<Record<keyof RefusalReport, unknown>>[] = [
      { tokenId: 'abc' },
      { tokenId: undefined },
      { itemId: '' },
      { itemId: 'x'.repeat(65) },
      { itemId: 'a:b' },
      { reason: 'no_badge' },
      { reason: 'because' },
      { merchant: 'short' },
      { timestamp: String(NOW) },
      { timestamp: 1.5 },
      { signature: undefined },
    ];
    for (const change of cases) {
      expect(verifyRefusal({ ...report, ...change } as Partial<RefusalReport>, [merchant.verifyKey], NOW)).toBe('malformed');
    }
    expect(verifyRefusal({}, [merchant.verifyKey], NOW)).toBe('malformed');
  });

  it('cannot be confused by an item id that contains a separator', () => {
    // "a:b" with reason "c" would otherwise sign the same bytes as item "a" with reason "b:c".
    expect(() => verifyRefusal(signRefusal(signer, { ...fields, itemId: 'a:b' }, NOW), [merchant.verifyKey], NOW)).not.toThrow();
    expect(verifyRefusal(signRefusal(signer, { ...fields, itemId: 'a:b' }, NOW), [merchant.verifyKey], NOW)).toBe('malformed');
  });
});
