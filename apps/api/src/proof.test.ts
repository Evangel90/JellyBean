import { describe, expect, it } from 'vitest';
import { adultCutoff, adultProofRequest, proofContext, provingAccounts } from './proof.ts';

const PARENT = '3kBx2h5Y2veb4hZgAJWPrr8RyQESKm5TjzF3ti1QQ4VSYLwK1G';
const CRED = 'ab'.repeat(48);
const CUTOFF = '20081202';

// The shape the wallet returns (taken from a presentation made on testnet, proof values left out).
const credential = (over: Record<string, unknown> = {}, subject: Record<string, unknown> = {}) => ({
  type: ['VerifiableCredential', 'ConcordiumVerifiableCredentialV1', 'ConcordiumAccountBasedCredential'],
  credentialSubject: {
    id: `did:ccd:testnet:cred:${CRED}`,
    statement: [{ type: 'AttributeInRange', attributeTag: 'dob', lower: '18000101', upper: CUTOFF }],
    ...subject,
  },
  issuer: 'did:ccd:testnet:idp:0',
  proof: { type: 'ConcordiumZKProofV4', created: '2026-12-02T17:00:00Z', proofValue: '00' },
  ...over,
});
const presentation = (...verifiableCredential: unknown[]) => ({ type: ['VerifiablePresentation', 'ConcordiumVerifiablePresentationV1'], verifiableCredential });
const resolve = async (credId: string) => (credId === CRED ? PARENT : null);

describe('adultCutoff', () => {
  it('is the birthdate of someone who turns 18 today', () => {
    expect(adultCutoff(new Date('2026-12-02T10:00:00Z'))).toBe('20081202');
    expect(adultCutoff(new Date('2028-02-29T23:59:59Z'))).toBe('20100301');
  });
});

describe('adultProofRequest', () => {
  it('asks one question, from the account credential only, and names the account in the context', () => {
    const request = adultProofRequest(PARENT, 'topic-1');
    expect(request.contextString).toBe(proofContext(PARENT));
    expect(request.contextString).toContain(PARENT);
    expect(request.requestedClaims).toHaveLength(1);
    expect(request.requestedClaims[0].source).toEqual(['accountCredential']);
    expect(request.requestedClaims[0].statements).toEqual([{ type: 'AttributeInRange', attributeTag: 'dob', lower: '18000101', upper: adultCutoff() }]);
  });
});

describe('provingAccounts', () => {
  it('names the account behind an account-based 18+ proof', async () => {
    expect(await provingAccounts(presentation(credential()), CUTOFF, resolve)).toEqual([PARENT]);
  });

  it('ignores an identity-based proof, which names no account', async () => {
    const identityBased = credential({ type: ['VerifiableCredential', 'ConcordiumVerifiableCredentialV1', 'ConcordiumIdBasedCredential'] }, { id: 'c0ffee' });
    expect(await provingAccounts(presentation(identityBased), CUTOFF, resolve)).toEqual([]);
  });

  it('ignores a proof of anything other than "born on or before the cutoff"', async () => {
    const statements = [
      [],
      [{ type: 'AttributeInRange', attributeTag: 'dob', lower: '18000101', upper: '20200101' }],
      [{ type: 'AttributeInRange', attributeTag: 'idDocExpiresAt', lower: '18000101', upper: CUTOFF }],
      [{ type: 'AttributeInSet', attributeTag: 'dob', set: [CUTOFF] }],
      [{ type: 'AttributeInRange', attributeTag: 'dob', lower: '18000101', upper: 'yesterday' }],
    ];
    for (const statement of statements) expect(await provingAccounts(presentation(credential({}, { statement })), CUTOFF, resolve)).toEqual([]);
  });

  it('ignores a credential on another network, a malformed id, or one the chain does not know', async () => {
    expect(await provingAccounts(presentation(credential({}, { id: `did:ccd:mainnet:cred:${CRED}` })), CUTOFF, resolve)).toEqual([]);
    expect(await provingAccounts(presentation(credential({}, { id: `did:ccd:testnet:cred:${CRED.slice(2)}` })), CUTOFF, resolve)).toEqual([]);
    expect(await provingAccounts(presentation(credential({}, { id: `did:ccd:testnet:cred:${'cd'.repeat(48)}` })), CUTOFF, resolve)).toEqual([]);
    expect(await provingAccounts({}, CUTOFF, resolve)).toEqual([]);
    expect(await provingAccounts(null, CUTOFF, resolve)).toEqual([]);
  });
});
