// Read routes for the web app, plus the parent's pause switch.
// Everything a merchant could need comes from chain; the only off-chain data here is the child's
// first name and avatar, which never leave this service.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { Router } from 'express';
import { currentFamily, describedAs, stateFile } from './family-context.ts';
import { canSign, fail, inOrder, signing } from './shared.ts';
import {
  RULE_KEYS,
  agentTimeline,
  balanceOf as chainBalance,
  explorerAccount,
  explorerTx,
  getRule,
  registry,
  setRule,
  transferWithMemo,
  type Account,
  type TimelineEvent,
} from '@jellybean/concordium';
import { EVM_PAY, evmTxUrl, usdc } from '@jellybean/evm';

interface RegistryRecord {
  external_reference?: unknown;
  token_id: string | number;
  token_address?: string;
  owner_account: string;
  agent_wallet: string | null;
  status: string;
  registered_at?: string;
}

interface Profile {
  child: string;
  agent: string;
  avatar: string;
}

/** Largest single top-up the API will send: 100 CCD. */
const MAX_TOPUP = 100_000_000n;

const DEFAULT_PROFILES: Record<string, Profile> = { '1628': { child: 'Maya', agent: 'Bean', avatar: 'tangerine' } };

// Each family has its own profiles. Only the demo family starts with the demo child.
function profiles(): Record<string, Profile> {
  const file = stateFile('family.json');
  if (!existsSync(file)) writeFileSync(file, JSON.stringify(currentFamily().demo ? DEFAULT_PROFILES : {}, null, 2), { mode: 0o600 });
  return JSON.parse(readFileSync(file, 'utf8')) as Record<string, Profile>;
}

/** Saves a child's private profile for an agent and drops cached views so the name shows at once. */
export function saveProfile(tokenId: string, profile: Profile): void {
  const all = profiles();
  all[tokenId] = { child: profile.child, agent: profile.agent, avatar: profile.avatar };
  writeFileSync(stateFile('family.json'), JSON.stringify(all, null, 2), { mode: 0o600 });
  familyCache().clear();
}

export const profileOf = (tokenId: string): Profile => profiles()[tokenId] ?? { child: 'Child', agent: `Agent #${tokenId}`, avatar: 'grape' };

export const balanceOf = async (address: string) => (await chainBalance(address)).toString();

// Chain and registry reads take seconds, so results are held briefly and shared between requests.
// Anything this service writes clears the cache, so a parent's own change shows at once.
const FRESH_MS = 15_000;
/** Drops the current family's cached reads. Call it after anything this service writes to chain. */
export const clearCache = () => familyCache().clear();
/**
 * For this service's own rule changes and top-ups. The registry and balance reads can trail a confirmed
 * transaction by a few seconds, and a read in that window would be cached as if it were current, so the
 * cache is dropped again shortly after.
 */
function clearCacheNowAndSoon(): void {
  const mine = familyCache();
  mine.clear();
  for (const ms of [4000, 10000]) setTimeout(() => mine.clear(), ms).unref();
}

// One cache per family: a view holds the child's name, and one family's write must not wait on another's read.
const familyCache = () => currentFamily().cache as Map<string, { at: number; value: Promise<unknown>; refreshing?: boolean }>;
export function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const cache = familyCache();
  const hit = cache.get(key);
  if (!hit) {
    const value = load();
    cache.set(key, { at: Date.now(), value });
    value.catch(() => cache.get(key)?.value === value && cache.delete(key));
    return value;
  }
  // Older than FRESH_MS: answer with what we have and refresh behind it.
  if (Date.now() - hit.at >= FRESH_MS && !hit.refreshing) {
    hit.refreshing = true;
    load().then(
      (fresh) => cache.get(key) === hit && cache.set(key, { at: Date.now(), value: Promise.resolve(fresh) }),
      () => { hit.refreshing = false; },
    );
  }
  return hit.value as Promise<T>;
}

/** What the chain says about an agent. Safe to show to anyone: no names, no owner. */
async function publicFacts(record: RegistryRecord) {
  const tokenId = String(record.token_id);
  const [ageBand, cap, paused, adultProof] = await Promise.all([
    getRule(tokenId, RULE_KEYS.ageBand),
    getRule(tokenId, RULE_KEYS.maxPerPurchase),
    getRule(tokenId, RULE_KEYS.paused),
    getRule(tokenId, RULE_KEYS.adultProof),
  ]);
  // The rule is only a pointer the owner wrote. "Verified adult" is true only if it passes the same
  // check a shop's guard makes: a trusted verifier's attestation on chain that names this agent's owner.
  // (Imported here so this function is the only part of the file the proof work touches.)
  const { checkAdultProof, simulatedProofAllowed } = await import('@jellybean/concordium');
  const proof = await checkAdultProof(adultProof, record.owner_account, { allowSimulatedProof: simulatedProofAllowed() });
  return {
    tokenId,
    badge: record.token_address ?? null,
    status: record.status !== 'Active' ? 'revoked' : paused === '1' ? 'paused' : 'active',
    verifiedAdult: proof.ok,
    /** True when the attestation was written without a proof, for testing on testnet. */
    adultProofSimulated: Boolean(proof.simulated),
    /** The value of the rule as written, valid or not. */
    adultProof: adultProof || null,
    /** The attestation transaction, when the rule passes the check. */
    adultProofUrl: proof.ok ? proof.explorerUrl : null,
    /** Why the rule does not count: not_set, not_a_transaction, not_found, failed, not_an_attestation, untrusted_verifier, wrong_owner, simulated, chain_unreachable. */
    adultProofProblem: proof.ok ? null : proof.problem,
    ageBand,
    maxPerPurchaseMicroCcd: cap && /^\d+$/.test(cap) ? cap : null,
    // An agent with an external key bound to it (see @jellybean/evm) carries the same identity on Ethereum.
    chains: record.external_reference ? ['concordium', 'ethereum'] : ['concordium'],
    registeredAt: record.registered_at ?? null,
  };
}

/** The parent's view of an agent: public facts plus the private profile, wallet and balance. */
async function parentView(record: RegistryRecord) {
  const full = record.token_address ? record : ((await registry<RegistryRecord | null>('agent_of', { token_id: String(record.token_id) })) ?? record);
  const [facts, balanceMicroCcd] = await Promise.all([publicFacts(full), full.agent_wallet ? balanceOf(full.agent_wallet) : '0']);
  return {
    ...facts,
    profile: profileOf(facts.tokenId),
    owner: full.owner_account,
    wallet: full.agent_wallet,
    walletUrl: full.agent_wallet ? explorerAccount(full.agent_wallet) : null,
    balanceMicroCcd,
  };
}

export const viewOf = (record: RegistryRecord) => cached(`view:${record.token_id}`, () => parentView(record));

export async function findAgent(id: string): Promise<RegistryRecord | null> {
  return cached(`find:${id}`, () => lookUp(id));
}

async function lookUp(id: string): Promise<RegistryRecord | null> {
  if (/^\d+$/.test(id)) return registry<RegistryRecord | null>('agent_of', { token_id: id });
  try {
    return await registry<RegistryRecord | null>('agent_by_token_address', { token_address: id });
  } catch (err) {
    // A mistyped badge fails its checksum; that is "not found", not an outage.
    if (/checksum|base58|invalid|not found/i.test(String((err as Error).message))) return null;
    throw err;
  }
}

export function familyRoutes(deps: { sponsor: Account; shopNames: Record<string, string>; itemNames: () => Promise<Record<string, string>> }) {
  const router = Router();
  const parent = currentFamily().owner;
  const treasury = currentFamily().jar;

  const asParent = <T>(job: () => Promise<T>) => inOrder(parent.address, job);
  const asTreasury = <T>(job: () => Promise<T>) => inOrder(treasury.address, job);


  // The timeline comes from a public history service that is sometimes unreachable. The rest of the
  // page is still useful without it, so a failure here returns null instead of failing the request.
  const timelineFor = (tokenId: string, wallet: string) =>
    cached(`timeline:${tokenId}`, () => readTimeline(tokenId, wallet)).catch((err) => {
      console.error('timeline unavailable:', (err as Error).message);
      return null;
    });

  async function readTimeline(tokenId: string, wallet: string): Promise<(TimelineEvent & { itemName?: string; shop?: string })[]> {
    const [events, names] = await Promise.all([
      agentTimeline({ tokenId, agentAddress: wallet, auditAddress: deps.sponsor.address }),
      deps.itemNames().catch(() => ({}) as Record<string, string>),
    ]);
    return events.map((e) => ({
      ...e,
      itemName: e.itemId ? names[e.itemId] : undefined,
      shop: e.external ? undefined : e.counterparty ? (e.counterparty === treasury.address ? 'Family jar' : deps.shopNames[e.counterparty]) : undefined,
      // A purchase paid on another chain: where to see the payment itself, and what it cost there.
      ...(e.external
        ? { external: { ...e.external, chainName: e.external.network === EVM_PAY.network ? EVM_PAY.name : e.external.network, explorerUrl: e.external.network === EVM_PAY.network ? evmTxUrl(e.external.transaction) : null, paidUsdc: e.external.amount ? usdc(e.external.amount) : null } }
        : {}),
    }));
  }

  // Public: what a shop or anyone else sees for a badge.
  router.get('/badge/:id', async (req, res) => {
    try {
      const record = await findAgent(req.params.id.trim());
      if (!record) return void res.status(404).json({ error: 'not_found' });
      res.json(await publicFacts(record));
    } catch (err) {
      fail(res, err);
    }
  });

  router.get('/family', async (_req, res) => {
    try {
      const { agents } = await cached('owned', () => registry<{ agents: RegistryRecord[] }>('agents_by_owner', { owner_account: parent.address }));
      const [views, treasuryBalance] = await Promise.all([Promise.all(agents.map(viewOf)), cached('treasury', () => balanceOf(treasury.address))]);
      const timelines = (
        await Promise.all(
          views.filter((a) => a.wallet).map(async (a) => (await timelineFor(a.tokenId, a.wallet!))?.map((e) => ({ ...e, tokenId: a.tokenId, profile: a.profile })) ?? null),
        )
      );
      const recent = timelines
        .flatMap((events) => events ?? [])
        .sort((a, b) => b.time.localeCompare(a.time));
      res.json({
        parent: { address: parent.address, url: explorerAccount(parent.address) },
        treasury: { address: treasury.address, url: explorerAccount(treasury.address), balanceMicroCcd: treasuryBalance },
        agents: views,
        recent,
        timelineUnavailable: timelines.some((events) => events === null),
        devSigner: canSign(),
        signing: signing(),
      });
    } catch (err) {
      fail(res, err);
    }
  });

  router.get('/agents/:tokenId', async (req, res) => {
    if (!/^\d+$/.test(req.params.tokenId)) return void res.status(400).json({ error: 'invalid_token_id' });
    try {
      const record = await findAgent(req.params.tokenId);
      if (!record) return void res.status(404).json({ error: 'not_found' });
      // The private view holds a child's name and balance: only for the family that owns the agent.
      if (record.owner_account !== parent.address) return void res.status(404).json({ error: 'not_your_agent' });
      const [view, events] = await Promise.all([
        viewOf(record),
        record.agent_wallet ? timelineFor(String(record.token_id), record.agent_wallet) : [],
      ]);
      res.json({ ...view, events: events ?? [], timelineUnavailable: events === null, devSigner: canSign(), signing: signing() });
    } catch (err) {
      fail(res, err);
    }
  });

  // Rule changes. Each one is a transaction signed by the parent's account.
  router.post('/agents/:tokenId/rules', async (req, res) => {
    const { paused, ageBand, maxPerPurchaseMicroCcd } = req.body as { paused?: unknown; ageBand?: unknown; maxPerPurchaseMicroCcd?: unknown };
    const changes: [string, string][] = [];
    if (typeof paused === 'boolean') changes.push([RULE_KEYS.paused, paused ? '1' : '0']);
    if (typeof ageBand === 'string' && /^\d{1,2}-\d{1,2}$/.test(ageBand)) changes.push([RULE_KEYS.ageBand, ageBand]);
    if (typeof maxPerPurchaseMicroCcd === 'string' && /^\d{1,15}$/.test(maxPerPurchaseMicroCcd)) changes.push([RULE_KEYS.maxPerPurchase, maxPerPurchaseMicroCcd]);
    if (!/^\d+$/.test(req.params.tokenId) || changes.length !== Object.keys(req.body ?? {}).length || !changes.length) {
      return void res.status(400).json({ error: 'invalid_request' });
    }
    if (!canSign()) return void res.status(403).json({ error: 'sign_in_your_wallet' });
    try {
      const record = await findAgent(req.params.tokenId);
      if (!record) return void res.status(404).json({ error: 'not_found' });
      if (record.owner_account !== parent.address) return void res.status(403).json({ error: 'not_your_agent' });
      const name = profileOf(req.params.tokenId).agent;
      // What a parent's wallet shows for each change.
      const label = (key: string, value: string) =>
        key === RULE_KEYS.paused ? `${value === '1' ? 'Pause' : 'Resume'} ${name}` : key === RULE_KEYS.maxPerPurchase ? `Change ${name}'s limit` : `Change ${name}'s age band`;
      const transactions: string[] = [];
      for (const [key, value] of changes) transactions.push(await asParent(() => describedAs(label(key, value), () => setRule(parent, req.params.tokenId, key, value))));
      clearCacheNowAndSoon();
      res.json({ transactions, explorerUrls: transactions.map(explorerTx) });
    } catch (err) {
      fail(res, err);
    }
  });

  // Moves money from the family jar to the agent's account, with an allowance memo.
  router.post('/agents/:tokenId/topup', async (req, res) => {
    const { amountMicroCcd } = req.body as { amountMicroCcd?: unknown };
    if (!/^\d+$/.test(req.params.tokenId) || typeof amountMicroCcd !== 'string' || !/^\d{1,15}$/.test(amountMicroCcd)) {
      return void res.status(400).json({ error: 'invalid_request' });
    }
    const amount = BigInt(amountMicroCcd);
    if (amount <= 0n || amount > MAX_TOPUP) return void res.status(400).json({ error: 'amount_out_of_range' });
    if (!canSign()) return void res.status(403).json({ error: 'sign_in_your_wallet' });
    try {
      const record = await findAgent(req.params.tokenId);
      if (!record) return void res.status(404).json({ error: 'not_found' });
      if (record.owner_account !== parent.address) return void res.status(403).json({ error: 'not_your_agent' });
      if (!record.agent_wallet) return void res.status(409).json({ error: 'agent_has_no_wallet' });
      const transaction = await asTreasury(() => transferWithMemo(treasury, record.agent_wallet!, amount, { v: 1, t: 'allowance', a: req.params.tokenId, r: 'topup' }));
      clearCacheNowAndSoon();
      res.json({ transaction, explorerUrl: explorerTx(transaction) });
    } catch (err) {
      fail(res, err);
    }
  });

  return router;
}
