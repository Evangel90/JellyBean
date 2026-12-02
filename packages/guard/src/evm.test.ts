import { describe, expect, it } from 'vitest';
import { RULE_KEYS } from '@jellybean/concordium';
import { checkEvmPayer, type EvmGuardConfig, type EvmReader, type PayerProof } from './evm.ts';
import type { Item, RegistryReader } from './index.ts';

const ADDRESS = '0x46185C43daA6D8dCDCa3d7451f8D2643D55a11aA';
const OTHER = '0x000000000000000000000000000000000000dEaD';
const BADGE = 'JyP9VwjAsDr5ToCqGbiuS';
const KEY = { publicKey: `04${'ab'.repeat(64)}` };
const book: Item = { id: 'book-001', name: 'Book', priceMicroCcd: 1_000_000n };
const game16: Item = { id: 'game-16', name: 'Game', priceMicroCcd: 1_000_000n, minAge: 16 };
const bike: Item = { id: 'bike', name: 'Bike', priceMicroCcd: 9_000_000n };

const rules: Record<string, string | null> = {
  [RULE_KEYS.paused]: '0',
  [RULE_KEYS.ageBand]: '13-15',
  [RULE_KEYS.maxPerPurchase]: '5000000',
  [RULE_KEYS.adultProof]: 'proof-tx',
};

function registry(opts: { status?: string; rules?: Record<string, string | null> } = {}): RegistryReader {
  return {
    agentByBadge: async (badge) => (badge === BADGE ? { token_id: '1645', owner_account: 'parent', agent_wallet: 'ccd-wallet', status: opts.status ?? 'Active' } : null),
    getRule: async (_tokenId, key) => ({ ...rules, ...opts.rules })[key] ?? null,
  };
}

/** Knows one linked address. Records what it was asked. */
function reader(opts: { answer?: Awaited<ReturnType<EvmReader['agentOfAddress']>>; error?: Error } = {}) {
  const asked: { address: string; proof: PayerProof }[] = [];
  const evm: EvmReader = {
    agentOfAddress: async (address, proof) => {
      asked.push({ address, proof });
      if (opts.error) throw opts.error;
      if ('answer' in opts) return opts.answer ?? null;
      return address === ADDRESS ? { tokenId: '1645', badge: BADGE, address: ADDRESS } : null;
    },
  };
  return { evm, asked };
}

const config = (evm: EvmReader, extra: Partial<EvmGuardConfig> = {}): EvmGuardConfig => ({
  payTo: 'merchant',
  facilitatorUrl: 'http://facilitator.invalid',
  registry: registry(),
  evm,
  ...extra,
});

const reason = async (decision: ReturnType<typeof checkEvmPayer>) => {
  const d = await decision;
  return d.ok ? 'ok' : d.reason;
};

describe('checkEvmPayer', () => {
  it('allows a linked address buying within the agent\'s rules and returns the same agent record', async () => {
    const decision = await checkEvmPayer(ADDRESS, book, config(reader().evm), KEY);
    expect(decision).toEqual({
      ok: true,
      agent: { tokenId: '1645', badge: BADGE, owner: 'parent', wallet: 'ccd-wallet', ageBand: '13-15', maxPerPurchase: 5_000_000n },
    });
  });

  it('accepts the address in lower case and hands the reader the checksummed form', async () => {
    const { evm, asked } = reader();
    expect(await reason(checkEvmPayer(ADDRESS.toLowerCase(), book, config(evm), KEY))).toBe('ok');
    expect(asked[0].address).toBe(ADDRESS);
  });

  it('applies the same rules as on Concordium: age gate, limit, pause, revoke, adult proof', async () => {
    const { evm } = reader();
    expect(await reason(checkEvmPayer(ADDRESS, game16, config(evm), KEY))).toBe('age_gate');
    expect(await reason(checkEvmPayer(ADDRESS, bike, config(evm), KEY))).toBe('over_cap');
    expect(await reason(checkEvmPayer(ADDRESS, book, config(evm, { registry: registry({ rules: { [RULE_KEYS.paused]: '1' } }) }), KEY))).toBe('paused');
    expect(await reason(checkEvmPayer(ADDRESS, book, config(evm, { registry: registry({ status: 'Revoked' }) }), KEY))).toBe('revoked');
    const noProof = config(evm, { requireAdultProof: true, registry: registry({ rules: { [RULE_KEYS.adultProof]: null } }) });
    expect(await reason(checkEvmPayer(ADDRESS, book, noProof, KEY))).toBe('no_adult_proof');
  });

  it('refuses an address that is not linked to any agent', async () => {
    expect(await checkEvmPayer(OTHER, book, config(reader().evm), KEY)).toMatchObject({ ok: false, reason: 'unknown_agent' });
  });

  it('refuses a real badge presented from an address it is not linked to', async () => {
    expect(await reason(checkEvmPayer(OTHER, book, config(reader().evm), { badge: BADGE }))).toBe('wrong_wallet');
    expect(await reason(checkEvmPayer(ADDRESS, book, config(reader().evm), { badge: BADGE }))).toBe('ok');
  });

  it('refuses without asking the registry when there is no address or nothing to look it up with', async () => {
    const { evm, asked } = reader();
    expect(await reason(checkEvmPayer('4pMxefedDeZ4iMBeEE4KM2Q8NduJFKdF3kcwyCiUdDx97zaLc8', book, config(evm), KEY))).toBe('unknown_agent');
    expect(await reason(checkEvmPayer(undefined as never, book, config(evm), KEY))).toBe('unknown_agent');
    expect(await reason(checkEvmPayer(ADDRESS, book, config(evm)))).toBe('no_badge');
    expect(asked).toEqual([]);
  });

  it('does not trust a reader that answers with a different address or badge', async () => {
    const wrongAddress = reader({ answer: { tokenId: '1645', badge: BADGE, address: OTHER } });
    expect(await reason(checkEvmPayer(ADDRESS, book, config(wrongAddress.evm), KEY))).toBe('wrong_wallet');
    const wrongBadge = reader({ answer: { tokenId: '1628', badge: 'another-badge', address: ADDRESS } });
    expect(await reason(checkEvmPayer(ADDRESS, book, config(wrongBadge.evm), { badge: BADGE }))).toBe('wrong_wallet');
  });

  it('fails closed when the registry cannot be reached', async () => {
    const down = reader({ error: new Error('the agent registry service could not be reached (fetch failed)') });
    expect(await reason(checkEvmPayer(ADDRESS, book, config(down.evm), KEY))).toBe('registry_unavailable');
    const bad = reader({ error: new Error('agent_by_token_address: Invalid Base58Check encoding') });
    expect(await reason(checkEvmPayer(ADDRESS, book, config(bad.evm), { badge: 'junk' }))).toBe('unknown_agent');
  });
});
