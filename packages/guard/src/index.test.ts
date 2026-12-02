import { describe, expect, it } from 'vitest';
import { RULE_KEYS } from '@jellybean/concordium';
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
function fakeRegistry(opts: { record?: unknown; rules?: Record<string, string | null>; agentError?: Error; ruleError?: Error } = {}): RegistryReader {
  return {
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

  it('requires an adult proof only when the merchant asks for one', async () => {
    const noProof = fakeRegistry({ rules: { [RULE_KEYS.adultProof]: null } });
    expect(await reasonFor(book, noProof, { requireAdultProof: true })).toBe('no_adult_proof');
    expect(await reasonFor(book, noProof)).toBe('ok');
    expect(await reasonFor(book, fakeRegistry(), { requireAdultProof: true })).toBe('ok');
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
