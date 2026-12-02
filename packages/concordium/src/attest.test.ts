import { describe, expect, it } from 'vitest';
import { JELLYBEAN_VERIFIER, SIMULATED_PROOF, checkAdultProof, decodeAttestation, encodeAttestation, type ChainRecord } from './attest.ts';
import { MAX_MEMO_BYTES } from './memo.ts';

const OWNER = '3kBx2h5Y2veb4hZgAJWPrr8RyQESKm5TjzF3ti1QQ4VSYLwK1G';
const ANCHOR = 'b2'.repeat(32);
const HASH = 'a1'.repeat(32);
const hexOf = (blob: { data: ArrayBuffer | Uint8Array }) => Buffer.from(blob.data as ArrayBuffer).toString('hex');

describe('adult attestation', () => {
  it('round-trips and fits in one data transaction with room to spare', () => {
    const hex = hexOf(encodeAttestation({ v: 1, t: 'adult', o: OWNER, x: ANCHOR }));
    expect(hex.length / 2).toBeLessThan(MAX_MEMO_BYTES - 64);
    expect(decodeAttestation(hex)).toEqual({ v: 1, t: 'adult', o: OWNER, x: ANCHOR });
  });

  it('carries the simulated marker in clear text', () => {
    const hex = hexOf(encodeAttestation({ v: 1, t: 'adult', o: OWNER, x: SIMULATED_PROOF }));
    expect(Buffer.from(hex, 'hex').toString('utf8')).toContain('"x":"dev-simulated"');
  });

  it('will not write an attestation without a real account address and proof reference', () => {
    expect(() => encodeAttestation({ v: 1, t: 'adult', o: 'parent', x: ANCHOR })).toThrow();
    expect(() => encodeAttestation({ v: 1, t: 'adult', o: OWNER, x: 'because I said so' })).toThrow();
    expect(() => encodeAttestation({ v: 1, t: 'adult', o: OWNER, x: '' })).toThrow();
  });

  it('does not decode other records as attestations', () => {
    const hex = (value: unknown) => Buffer.from(JSON.stringify(value), 'utf8').toString('hex');
    expect(decodeAttestation(hex({ v: 1, t: 'refused', a: '1628', i: 'game-13', r: 'age_gate' }))).toBeUndefined();
    expect(decodeAttestation(hex({ v: 1, t: 'adult', o: OWNER }))).toBeUndefined();
    expect(decodeAttestation('a26474797065664343445652')).toBeUndefined();
    expect(decodeAttestation('')).toBeUndefined();
  });
});

describe('checkAdultProof', () => {
  const record = (x: string, sender = JELLYBEAN_VERIFIER): ChainRecord => ({
    sender,
    succeeded: true,
    dataHex: Buffer.from(JSON.stringify({ v: 1, t: 'adult', o: OWNER, x }), 'utf8').toString('hex'),
  });

  it('reports what the proof rests on', async () => {
    expect(await checkAdultProof(HASH, OWNER, { read: async () => record(ANCHOR) })).toMatchObject({
      ok: true,
      transaction: HASH,
      verifier: JELLYBEAN_VERIFIER,
      simulated: false,
      proofReference: ANCHOR,
    });
  });

  it('names the problem, and flags a simulated proof even when it is not accepted', async () => {
    expect(await checkAdultProof(null, OWNER)).toMatchObject({ ok: false, problem: 'not_set' });
    expect(await checkAdultProof('proof-tx', OWNER)).toMatchObject({ ok: false, problem: 'not_a_transaction' });
    expect(await checkAdultProof(HASH, OWNER, { read: async () => null })).toMatchObject({ ok: false, problem: 'not_found' });
    expect(await checkAdultProof(HASH, OWNER, { read: async () => record(ANCHOR, OWNER) })).toMatchObject({ ok: false, problem: 'untrusted_verifier' });
    expect(await checkAdultProof(HASH, JELLYBEAN_VERIFIER, { read: async () => record(ANCHOR) })).toMatchObject({ ok: false, problem: 'wrong_owner' });
    expect(await checkAdultProof(HASH, OWNER, { read: async () => record(SIMULATED_PROOF) })).toMatchObject({ ok: false, problem: 'simulated', simulated: true });
    expect(await checkAdultProof(HASH, OWNER, { read: async () => record(SIMULATED_PROOF), allowSimulatedProof: true })).toMatchObject({ ok: true, simulated: true });
    const down = async () => {
      throw new Error('UNAVAILABLE');
    };
    expect(await checkAdultProof(HASH, OWNER, { read: down })).toMatchObject({ ok: false, problem: 'chain_unreachable' });
  });
});
