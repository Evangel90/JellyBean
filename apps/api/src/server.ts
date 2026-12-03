// JellyBean API. For now it hosts the x402 facilitator (which sponsors every fee) and the
// audit endpoint that anchors refusals on chain. Family, lesson and goal routes come later.
import express from 'express';
import type { PaymentPayload, PaymentRequirements } from '@x402/core/types';
import {
  NETWORK,
  RULE_KEYS,
  X402_VERSION,
  account,
  accountVerifyKeys,
  agentTimeline,
  createFacilitator,
  facilitatorExtra,
  getRule,
  memoFromPayment,
  registry,
  verifyRefusal,
  writeAuditRecord,
  writeRefusalRecord,
  type RefusalReport,
} from '@jellybean/concordium';
import { createAgentRoutes } from './create.ts';
import { familyRoutes } from './family.ts';
import { shopRoutes } from './shop.ts';
import { allowanceRoutes } from './allowance.ts';
import { lessonNames, lessonRoutes } from './lessons.ts';
import { goalNames, goalRoutes } from './goals.ts';
import { familyItemNames, familyShopRoutes } from './familyshop.ts';
import { chatRoutes } from './chat.ts';
import { childPinRoutes } from './childpin.ts';
import { evmRoutes } from './evm.ts';
import { proofRoutes } from './proof.ts';
import { apiKeyGuard } from './auth.ts';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { SECRETS_DIR } from '@jellybean/concordium';
import { DEMO, family, familyIdOf, runAs, type Family } from './family-context.ts';
import { walletAuthRoutes, walletRoutes } from './walletroutes.ts';

// Refusal reports cost the sponsor a transaction each, so one merchant may only record this many per agent per window.
const REFUSAL_LIMIT = 10;
const REFUSAL_WINDOW_MS = 10 * 60_000;
const KEY_CACHE_MS = 5 * 60_000;

export function createApi() {
  const sponsor = account('sponsor');
  const facilitator = createFacilitator(sponsor);
  const app = express();
  app.disable('x-powered-by');
  // With JB_API_KEY set, only the shop-facing routes answer without the key (see auth.ts).
  app.use(apiKeyGuard());
  app.use(express.json({ limit: '200kb' }));

  // Transactions sent by the sponsor account must go out one at a time to keep its nonce in order.
  let queue: Promise<unknown> = Promise.resolve();
  const inOrder = <T>(job: () => Promise<T>): Promise<T> => {
    const next = queue.then(job, job);
    queue = next.catch(() => undefined);
    return next;
  };

  app.get('/health', (_req, res) => void res.json({ ok: true, sponsor: sponsor.address }));

  app.get('/facilitator/supported', (_req, res) => {
    res.json({ kinds: [{ x402Version: X402_VERSION, scheme: 'exact', network: NETWORK, extra: facilitatorExtra(facilitator) }] });
  });

  app.post('/facilitator/verify', async (req, res) => {
    const { paymentPayload, paymentRequirements } = req.body as { paymentPayload: PaymentPayload; paymentRequirements: PaymentRequirements };
    try {
      res.json(await facilitator.verify(paymentPayload, paymentRequirements));
    } catch (err) {
      res.json({ isValid: false, invalidReason: String((err as Error).message ?? err) });
    }
  });

  app.post('/facilitator/settle', async (req, res) => {
    const { paymentPayload, paymentRequirements } = req.body as { paymentPayload: PaymentPayload; paymentRequirements: PaymentRequirements };
    try {
      // Fees are only sponsored for registered agents paying from their registered wallet.
      const memo = memoFromPayment(paymentPayload);
      const verified = await facilitator.verify(paymentPayload, paymentRequirements);
      if (!verified.isValid) return void res.json({ success: false, errorReason: verified.invalidReason ?? 'invalid_payment' });
      if (!memo) return void res.json({ success: false, errorReason: 'missing_memo' });
      // The merchant checked the rules before its 402, but the parent may have paused or revoked the agent
      // since then. Read both again right before sponsoring; if either read fails, nothing is settled.
      const [{ agent_wallet }, status, paused] = await Promise.all([
        registry<{ agent_wallet: string | null }>('get_agent_wallet', { token_id: memo.a }),
        registry<{ exists?: boolean; active?: boolean; status?: string }>('is_active', { token_id: memo.a }),
        getRule(memo.a, RULE_KEYS.paused),
      ]);
      if (!agent_wallet || agent_wallet !== verified.payer) return void res.json({ success: false, errorReason: 'payer_is_not_a_registered_agent_wallet' });
      if (!status.exists || status.active !== true || status.status !== 'Active') return void res.json({ success: false, errorReason: 'agent_revoked' });
      if (paused === '1') return void res.json({ success: false, errorReason: 'agent_paused' });
      res.json(await facilitator.settle(paymentPayload, paymentRequirements));
    } catch (err) {
      res.json({ success: false, errorReason: String((err as Error).message ?? err) });
    }
  });

  // A merchant account's public keys, read from chain and kept for a few minutes.
  const keyCache = new Map<string, { at: number; keys: string[] }>();
  const merchantKeys = async (address: string) => {
    const hit = keyCache.get(address);
    if (hit && Date.now() - hit.at < KEY_CACHE_MS) return hit.keys;
    const keys = await accountVerifyKeys(address);
    keyCache.set(address, { at: Date.now(), keys });
    return keys;
  };
  // Times of recent reports per merchant+agent, and signatures already used (a report is good for one record).
  const recentReports = new Map<string, number[]>();
  const usedSignatures = new Map<string, number>();

  // Records a refusal on chain at the sponsor's cost. The report must be signed by the merchant's account key.
  app.post('/facilitator/audit/refusal', async (req, res) => {
    const report = (req.body ?? {}) as Partial<RefusalReport>;
    // Shape and age are checked before any network call; the signature needs the key from chain.
    const early = verifyRefusal(report, []);
    if (early === 'malformed') return void res.status(400).json({ error: 'invalid_refusal' });
    if (early === 'stale') return void res.status(401).json({ error: 'stale_refusal' });
    const { tokenId, itemId, reason, merchant, signature } = report as RefusalReport;
    try {
      // An account that does not exist has no keys, so its reports fail here too.
      const keys = await merchantKeys(merchant);
      if (verifyRefusal(report, keys) !== 'ok') return void res.status(401).json({ error: 'bad_signature' });

      const now = Date.now();
      for (const [sig, at] of usedSignatures) if (now - at > REFUSAL_WINDOW_MS) usedSignatures.delete(sig);
      if (usedSignatures.has(signature)) return void res.status(409).json({ error: 'refusal_already_reported' });
      const limitKey = `${merchant}:${tokenId}`;
      const recent = (recentReports.get(limitKey) ?? []).filter((at) => now - at < REFUSAL_WINDOW_MS);
      if (recent.length >= REFUSAL_LIMIT) return void res.status(429).json({ error: 'too_many_refusals' });
      recentReports.set(limitKey, [...recent, now]);
      usedSignatures.set(signature, now);

      const [status, { agent_wallet }] = await Promise.all([
        registry<{ exists: boolean }>('is_active', { token_id: tokenId }),
        registry<{ agent_wallet: string | null }>('get_agent_wallet', { token_id: tokenId }),
      ]);
      if (!status.exists) return void res.status(404).json({ error: 'unknown_agent' });
      const memo = { v: 1, t: 'refused', a: tokenId, i: itemId, r: reason, m: merchant } as const;
      // The record goes to the agent's own account so its history holds everything. An agent with no
      // wallet has no account to hold it, so it falls back to a data-only record.
      const transaction = await inOrder(() => (agent_wallet ? writeRefusalRecord(sponsor, agent_wallet, memo) : writeAuditRecord(sponsor, memo)));
      res.json({ transaction });
    } catch (err) {
      res.status(502).json({ error: String((err as Error).message ?? err) });
    }
  });

  // Names for the timeline. Item names come from the shops' public catalogues; shop names from their accounts.
  const merchantUrl = process.env.OUTSIDE_MERCHANT_URL ?? 'http://localhost:4021';
  let itemCache: { at: number; names: Record<string, string> } | undefined;
  const itemNames = async () => {
    if (itemCache && Date.now() - itemCache.at < 60_000) return itemCache.names;
    // Lesson titles and family shop items are local; the outside shop's catalogue is fetched and may be down.
    const outside = await fetch(`${merchantUrl}/items`, { signal: AbortSignal.timeout(5_000) })
      .then(async (res) => (await res.json()) as { id: string; name: string }[])
      .catch(() => []);
    const names = { ...Object.fromEntries(outside.map((i) => [i.id, i.name])), ...familyItemNames(), ...lessonNames(), ...goalNames() };
    itemCache = { at: Date.now(), names };
    return names;
  };
  const shopNames = {
    [account('merchantOutside').address]: 'Kite & Pebble',
    [account('merchantFamily').address]: 'Family shop',
    [account('treasury').address]: 'Family jar',
  };
  // Signing in with a wallet is how a family comes to exist, so it sits outside any family.
  app.use(walletAuthRoutes());

  // Everything below belongs to one family. Each family gets its own set of routers, built while
  // that family is "current", so the accounts and state files they hold are that family's own.
  const buildRouters = (who: Family) =>
    runAs(who, () => {
      const router = express.Router();
      router.use(walletRoutes());
      router.use(familyRoutes({ sponsor, shopNames, itemNames }));
      router.use(shopRoutes());
      const proof = proofRoutes();
      router.use(createAgentRoutes({ attestation: proof.parentAttestation }));
      router.use(allowanceRoutes());
      router.use(lessonRoutes());
      router.use(goalRoutes());
      router.use(familyShopRoutes());
      router.use(chatRoutes());
      router.use(childPinRoutes());
      router.use(proof);
      router.use(evmRoutes());
      return router;
    });
  const routers = new Map<string, Promise<express.Router>>();
  const routersFor = (id: string) => {
    let hit = routers.get(id);
    if (!hit) {
      hit = family(id).then(buildRouters);
      routers.set(id, hit);
      hit.catch(() => routers.delete(id));
    }
    return hit;
  };
  // The demo family and every family that has signed in before are set up at start, so their
  // weekly allowances run without waiting for someone to open a page.
  void routersFor(DEMO);
  const familiesDir = join(SECRETS_DIR, 'families');
  if (existsSync(familiesDir)) for (const id of readdirSync(familiesDir)) if (familyIdOf({ headers: { 'x-jb-family': id } }) === id) void routersFor(id).catch((err) => console.error(`family ${id} could not be set up:`, (err as Error).message));

  app.use(async (req, res, next) => {
    const id = familyIdOf(req);
    if (!id) return void res.status(400).json({ error: 'invalid_family' });
    try {
      const [who, router] = await Promise.all([family(id), routersFor(id)]);
      runAs(who, () => router(req, res, next));
    } catch (err) {
      console.error('family could not be set up:', err);
      res.status(502).json({ error: String((err as Error).message ?? err) });
    }
  });

  // What the parent sees: every payment, allowance, reward and refusal for one agent, read from chain.
  app.get('/agents/:tokenId/timeline', async (req, res) => {
    const tokenId = req.params.tokenId;
    if (!/^\d+$/.test(tokenId)) return void res.status(400).json({ error: 'invalid_token_id' });
    try {
      const { agent_wallet } = await registry<{ agent_wallet: string | null }>('get_agent_wallet', { token_id: tokenId });
      if (!agent_wallet) return void res.status(404).json({ error: 'agent_has_no_wallet' });
      res.json({ tokenId, wallet: agent_wallet, events: await agentTimeline({ tokenId, agentAddress: agent_wallet, auditAddress: sponsor.address }) });
    } catch (err) {
      res.status(502).json({ error: String((err as Error).message ?? err) });
    }
  });

  return app;
}
