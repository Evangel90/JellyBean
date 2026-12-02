import { describe, expect, it } from 'vitest';
import { JELLYBEAN_VERIFIER, RULE_KEYS, SIMULATED_PROOF, rememberFinal, type ChainRecord } from '@jellybean/concordium';
import { checkAgent, minAgeOfBand, type GuardConfig, type Item, type RegistryReader } from './index.ts';

const BADGE = 'JyP9Vd7z2nNJMgAatVwM3';
const book: Item = { id: 'book-001', name: 'Book', priceMicroCcd: 1_000_000n };
const game13: Item = { id: 'game-13', name: 'Game', priceMicroCcd: 1_000_000n, minAge: 13 };

const record = { token_id: '1628', owner_account: 'parent-account', agent_wallet: 'agent-wallet', status: 'Active' };
const rules: Record<string, string | null> = {
  [RULE_KEYS.paused]: '0',
  [RULE_KEYS.ageBand]: '8-12',
  [RULE_KEYS.maxPerPurchase]: '2000000',
  [RULE_KEYS.adultProof]: 'proof-tx',
};

/** A registry that answers from memory. Any rule can be overridden; `null` means "not set on chain". */
function fakeRegistry(
  opts: {
    record?: unknown;
    rules?: Record<string, string | null>;
    agentError?: Error;
    ruleError?: Error;
    /** Final transactions on the fake chain, by hash. */
    transactions?: Record<string, ChainRecord>;
    chainError?: Error;
  } = {},
): RegistryReader {
  return {
    readTransaction: async (hash) => {
      if (opts.chainError) throw opts.chainError;
      return opts.transactions?.[hash] ?? null;
    },
    agentByBadge: async () => {
      if (opts.agentError) throw opts.agentError;
      return ('record' in opts ? opts.record : record) as never;
    },
    getRule: async (_tokenId, key) => {
      if (opts.ruleError) throw opts.ruleError;
      return { ...rules, ...opts.rules }[key] ?? null;
    },
  };
}

const config = (registry: RegistryReader, extra: Partial<GuardConfig> = {}): GuardConfig => ({
  payTo: 'merchant',
  facilitatorUrl: 'http://facilitator.invalid',
  registry,
  ...extra,
});

async function reasonFor(item: Item, registry: RegistryReader, extra: Partial<GuardConfig> = {}) {
  const decision = await checkAgent(BADGE, item, config(registry, extra));
  return decision.ok ? 'ok' : decision.reason;
}

describe('checkAgent', () => {
  it('allows an active agent buying within its rules, and returns the agent record', async () => {
    const decision = await checkAgent(BADGE, book, config(fakeRegistry()));
    expect(decision).toEqual({
      ok: true,
      agent: { tokenId: '1628', badge: BADGE, owner: 'parent-account', wallet: 'agent-wallet', ageBand: '8-12', maxPerPurchase: 2_000_000n },
    });
  });

  it('refuses when no badge is presented, without asking the registry', async () => {
    const registry = fakeRegistry({ agentError: new Error('should not be called') });
    expect(await checkAgent(undefined, book, config(registry))).toMatchObject({ ok: false, reason: 'no_badge' });
    expect(await checkAgent('', book, config(registry))).toMatchObject({ ok: false, reason: 'no_badge' });
  });

  it('refuses a badge the registry does not know', async () => {
    expect(await reasonFor(book, fakeRegistry({ agentError: new Error('agent_by_token_address: agent not found') }))).toBe('unknown_agent');
    expect(await reasonFor(book, fakeRegistry({ record: null }))).toBe('unknown_agent');
    expect(await reasonFor(book, fakeRegistry({ record: { token_id: '7' } }))).toBe('unknown_agent');
  });

  it('fails closed when the registry cannot be reached', async () => {
    const down = new Error('agent_by_token_address: the agent registry service could not be reached (fetch failed)');
    const decision = await checkAgent(BADGE, book, config(fakeRegistry({ agentError: down })));
    expect(decision).toMatchObject({ ok: false, reason: 'registry_unavailable' });
    expect(decision.agent).toBeUndefined();
  });

  it('fails closed when the agent resolves but its rules cannot be read', async () => {
    expect(await reasonFor(book, fakeRegistry({ ruleError: new Error('get_metadata: HTTP 503') }))).toBe('registry_unavailable');
  });

  it('refuses a revoked agent, before looking at any other rule', async () => {
    const registry = fakeRegistry({ record: { ...record, status: 'Revoked' }, rules: { [RULE_KEYS.paused]: '1' } });
    const decision = await checkAgent(BADGE, book, config(registry));
    expect(decision).toMatchObject({ ok: false, reason: 'revoked', agent: { tokenId: '1628' } });
  });

  it('refuses a paused agent', async () => {
    expect(await reasonFor(book, fakeRegistry({ rules: { [RULE_KEYS.paused]: '1' } }))).toBe('paused');
  });

  it('treats a missing pause flag as not paused', async () => {
    expect(await reasonFor(book, fakeRegistry({ rules: { [RULE_KEYS.paused]: null } }))).toBe('ok');
  });

  describe('adult proof', () => {
    const PARENT = '3kBx2h5Y2veb4hZgAJWPrr8RyQESKm5TjzF3ti1QQ4VSYLwK1G';
    const OTHER = '4FmiTW2L2AccyR9VjzsnpWFSAcohXWf7Vf797i36y526mqiEcp';
    const ROGUE = '3U4sfVSqGG6XK8g6eho2qRYtnHc4MWJBG1dfxdtPGbfHwFxini';
    const ATTESTATION = 'a1'.repeat(32);
    const ANCHOR = 'b2'.repeat(32);
    const data = (content: unknown) => Buffer.from(JSON.stringify(content), 'utf8').toString('hex');
    const attested = (owner: string, x = ANCHOR, sender: string = JELLYBEAN_VERIFIER): ChainRecord => ({
      sender,
      succeeded: true,
      dataHex: data({ v: 1, t: 'adult', o: owner, x }),
    });
    const need = { requireAdultProof: true };
    /** An agent owned by PARENT whose rule points at `value`, on a chain holding `transactions`. */
    const agent = (value: string | null, transactions: Record<string, ChainRecord> = {}, owner = PARENT) =>
      fakeRegistry({ record: { ...record, owner_account: owner }, rules: { [RULE_KEYS.adultProof]: value }, transactions });

    it('is only checked when the merchant asks for one', async () => {
      expect(await reasonFor(book, agent(null))).toBe('ok');
      expect(await reasonFor(book, agent('anything'))).toBe('ok');
      expect(await reasonFor(book, agent(null), need)).toBe('no_adult_proof');
    });

    it('accepts an attestation from the trusted verifier that names the agent\'s owner', async () => {
      expect(await reasonFor(book, agent(ATTESTATION, { [ATTESTATION]: attested(PARENT) }), need)).toBe('ok');
    });

    it('refuses a value that is not a transaction hash', async () => {
      for (const value of ['proof-tx', 'yes', '1', ATTESTATION.toUpperCase(), ATTESTATION.slice(2), `${ATTESTATION}00`, PARENT]) {
        expect(await reasonFor(book, agent(value, { [value]: attested(PARENT) }), need)).toBe('no_adult_proof');
      }
    });

    it('refuses a hash that is not on chain', async () => {
      expect(await reasonFor(book, agent(ATTESTATION), need)).toBe('no_adult_proof');
    });

    it('refuses an attestation sent by an account that is not a trusted verifier', async () => {
      // The owner can write the very same content from their own account. It must not count.
      expect(await reasonFor(book, agent(ATTESTATION, { [ATTESTATION]: attested(PARENT, ANCHOR, PARENT) }), need)).toBe('no_adult_proof');
      expect(await reasonFor(book, agent(ATTESTATION, { [ATTESTATION]: attested(PARENT, ANCHOR, ROGUE) }), need)).toBe('no_adult_proof');
      expect(await reasonFor(book, agent(ATTESTATION, { [ATTESTATION]: { ...attested(PARENT), sender: null } }), need)).toBe('no_adult_proof');
    });

    it('trusts exactly the verifiers the merchant lists', async () => {
      const chain = { [ATTESTATION]: attested(PARENT, ANCHOR, ROGUE) };
      expect(await reasonFor(book, agent(ATTESTATION, chain), { ...need, trustedVerifiers: [ROGUE] })).toBe('ok');
      const ours = { [ATTESTATION]: attested(PARENT) };
      expect(await reasonFor(book, agent(ATTESTATION, ours), { ...need, trustedVerifiers: [ROGUE] })).toBe('no_adult_proof');
      expect(await reasonFor(book, agent(ATTESTATION, ours), { ...need, trustedVerifiers: [] })).toBe('no_adult_proof');
    });

    it('refuses an attestation that names a different account (copied from another family)', async () => {
      expect(await reasonFor(book, agent(ATTESTATION, { [ATTESTATION]: attested(OTHER) }), need)).toBe('no_adult_proof');
    });

    it('refuses once the agent is transferred to a new owner, and accepts the new owner\'s own proof', async () => {
      const second = 'c3'.repeat(32);
      const chain = { [ATTESTATION]: attested(PARENT), [second]: attested(OTHER) };
      expect(await reasonFor(book, agent(ATTESTATION, chain, PARENT), need)).toBe('ok');
      expect(await reasonFor(book, agent(ATTESTATION, chain, OTHER), need)).toBe('no_adult_proof');
      expect(await reasonFor(book, agent(second, chain, OTHER), need)).toBe('ok');
    });

    it('refuses a transaction that failed', async () => {
      const failed: ChainRecord = { sender: JELLYBEAN_VERIFIER, succeeded: false, dataHex: null };
      expect(await reasonFor(book, agent(ATTESTATION, { [ATTESTATION]: failed }), need)).toBe('no_adult_proof');
      // Even if a reader were to hand back content for a failed transaction, it does not count.
      expect(await reasonFor(book, agent(ATTESTATION, { [ATTESTATION]: { ...attested(PARENT), succeeded: false } }), need)).toBe('no_adult_proof');
    });

    it('refuses a trusted verifier\'s transaction that is not a well-formed attestation', async () => {
      const contents: (string | null)[] = [
        null,
        'zz',
        data('adult'),
        data({ v: 1, t: 'refused', a: '1628', o: PARENT, x: ANCHOR }),
        data({ v: 2, t: 'adult', o: PARENT, x: ANCHOR }),
        data({ v: 1, t: 'adult', o: PARENT }),
        data({ v: 1, t: 'adult', o: PARENT, x: 'trust me' }),
        data({ v: 1, t: 'adult', o: [PARENT], x: ANCHOR }),
      ];
      for (const dataHex of contents) {
        const chain = { [ATTESTATION]: { sender: JELLYBEAN_VERIFIER, succeeded: true, dataHex } };
        expect(await reasonFor(book, agent(ATTESTATION, chain), need)).toBe('no_adult_proof');
      }
    });

    it('fails closed when the chain cannot be read, without calling it "no proof"', async () => {
      const down = fakeRegistry({ record: { ...record, owner_account: PARENT }, rules: { [RULE_KEYS.adultProof]: ATTESTATION }, chainError: new Error('UNAVAILABLE') });
      const decision = await checkAgent(BADGE, book, config(down, need));
      expect(decision).toMatchObject({ ok: false, reason: 'registry_unavailable', agent: { tokenId: '1628' } });
      // A shop that does not require the proof never reads the chain for it.
      expect(await reasonFor(book, down)).toBe('ok');
    });

    it('accepts a simulated attestation only when the merchant allows simulated proofs', async () => {
      const chain = { [ATTESTATION]: attested(PARENT, SIMULATED_PROOF) };
      expect(await reasonFor(book, agent(ATTESTATION, chain), need)).toBe('no_adult_proof');
      expect(await reasonFor(book, agent(ATTESTATION, chain), { ...need, allowSimulatedProof: false })).toBe('no_adult_proof');
      expect(await reasonFor(book, agent(ATTESTATION, chain), { ...need, allowSimulatedProof: true })).toBe('ok');
      // Allowing simulated proofs does not loosen anything else.
      expect(await reasonFor(book, agent(ATTESTATION, { [ATTESTATION]: attested(OTHER, SIMULATED_PROOF) }), { ...need, allowSimulatedProof: true })).toBe('no_adult_proof');
      expect(await reasonFor(book, agent(ATTESTATION, { [ATTESTATION]: attested(PARENT, SIMULATED_PROOF, PARENT) }), { ...need, allowSimulatedProof: true })).toBe('no_adult_proof');
    });

    it('checks revoked and paused before the proof, and the proof before the age gate and cap', async () => {
      const noProof = { [RULE_KEYS.adultProof]: null };
      expect(await reasonFor(book, fakeRegistry({ record: { ...record, status: 'Revoked' }, rules: noProof }), need)).toBe('revoked');
      expect(await reasonFor(book, fakeRegistry({ rules: { ...noProof, [RULE_KEYS.paused]: '1' } }), need)).toBe('paused');
      expect(await reasonFor(game13, fakeRegistry({ rules: noProof }), need)).toBe('no_adult_proof');
    });

    it('reads each final attestation from chain once, however many purchases follow', async () => {
      let reads = 0;
      const chain: Record<string, ChainRecord> = {};
      const readTransaction = rememberFinal(async (hash) => {
        reads++;
        return chain[hash] ?? null;
      });
      const registry = { ...agent(ATTESTATION), readTransaction };
      // Not on chain yet: asked every time, never remembered as missing.
      expect(await reasonFor(book, registry, need)).toBe('no_adult_proof');
      expect(await reasonFor(book, registry, need)).toBe('no_adult_proof');
      expect(reads).toBe(2);
      chain[ATTESTATION] = attested(PARENT);
      for (let i = 0; i < 5; i++) expect(await reasonFor(book, registry, need)).toBe('ok');
      expect(reads).toBe(3);
      // The remembered record is the transaction, not the decision: a new owner is still refused.
      const moved = { ...agent(ATTESTATION, {}, OTHER), readTransaction };
      expect(await reasonFor(book, moved, need)).toBe('no_adult_proof');
      expect(reads).toBe(3);
    });
  });

  describe('age gate', () => {
    const band = (value: string | null) => fakeRegistry({ rules: { [RULE_KEYS.ageBand]: value } });

    it('passes when the lowest age of the band meets the gate exactly', async () => {
      expect(await reasonFor(game13, band('13-15'))).toBe('ok');
    });
    it('passes for an older band and for a single age', async () => {
      expect(await reasonFor(game13, band('16-17'))).toBe('ok');
      expect(await reasonFor(game13, band('13'))).toBe('ok');
    });
    it('fails when the band is below the gate', async () => {
      expect(await reasonFor(game13, band('8-12'))).toBe('age_gate');
    });
    it('fails when the band only reaches the gate at its top end', async () => {
      expect(await reasonFor(game13, band('12-13'))).toBe('age_gate');
      expect(await reasonFor(game13, band('10-15'))).toBe('age_gate');
    });
    it('fails when the band is missing or unreadable', async () => {
      expect(await reasonFor(game13, band(null))).toBe('age_gate');
      expect(await reasonFor(game13, band('teen'))).toBe('age_gate');
      expect(await reasonFor(game13, band('13+'))).toBe('age_gate');
    });
    it('is not applied to items with no minimum age', async () => {
      expect(await reasonFor(book, band(null))).toBe('ok');
    });
  });

  describe('per-purchase cap', () => {
    const cap = (value: string | null) => fakeRegistry({ rules: { [RULE_KEYS.maxPerPurchase]: value } });

    it('allows a price equal to the cap', async () => {
      expect(await reasonFor(book, cap('1000000'))).toBe('ok');
    });
    it('refuses a price one unit above the cap', async () => {
      expect(await reasonFor(book, cap('999999'))).toBe('over_cap');
    });
    it('refuses when no cap is set or it is not a whole number', async () => {
      expect(await reasonFor(book, cap(null))).toBe('over_cap');
      expect(await reasonFor(book, cap('lots'))).toBe('over_cap');
      expect(await reasonFor(book, cap('-5'))).toBe('over_cap');
      expect(await reasonFor(book, cap('1e9'))).toBe('over_cap');
    });
  });

  it('refuses an agent with no rules at all', async () => {
    const none = fakeRegistry({ rules: { [RULE_KEYS.paused]: null, [RULE_KEYS.ageBand]: null, [RULE_KEYS.maxPerPurchase]: null, [RULE_KEYS.adultProof]: null } });
    expect(await reasonFor(book, none)).toBe('over_cap');
    expect(await reasonFor(game13, none)).toBe('age_gate');
  });

  it('checks the age gate before the cap', async () => {
    const registry = fakeRegistry({ rules: { [RULE_KEYS.maxPerPurchase]: '1' } });
    expect(await reasonFor(game13, registry)).toBe('age_gate');
  });
});

describe('minAgeOfBand', () => {
  it('reads the lowest age of a band', () => {
    expect(minAgeOfBand('8-12')).toBe(8);
    expect(minAgeOfBand('13-15')).toBe(13);
    expect(minAgeOfBand('16')).toBe(16);
  });
  it('returns null for anything that is not a band', () => {
    for (const value of [null, '', 'teen', '13+', '-12', '8-', '8 - 12', '100-120']) expect(minAgeOfBand(value)).toBeNull();
  });
});
