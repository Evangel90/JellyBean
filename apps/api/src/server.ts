// JellyBean API. For now it hosts the x402 facilitator (which sponsors every fee) and the
// audit endpoint that anchors refusals on chain. Family, lesson and goal routes come later.
import express from 'express';
import type { PaymentPayload, PaymentRequirements } from '@x402/core/types';
import {
  NETWORK,
  X402_VERSION,
  account,
  agentTimeline,
  createFacilitator,
  facilitatorExtra,
  memoFromPayment,
  registry,
  writeAuditRecord,
} from '@jellybean/concordium';
import { createAgentRoutes } from './create.ts';
import { familyRoutes } from './family.ts';
import { shopRoutes } from './shop.ts';

const REASONS = new Set([
  'revoked', 'paused', 'no_adult_proof', 'age_gate', 'over_cap', 'wrong_wallet', 'bad_memo', 'payment_invalid', 'settlement_failed',
]);

export function createApi() {
  const sponsor = account('sponsor');
  const facilitator = createFacilitator(sponsor);
  const app = express();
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
      const { agent_wallet } = await registry<{ agent_wallet: string | null }>('get_agent_wallet', { token_id: memo.a });
      if (!agent_wallet || agent_wallet !== verified.payer) return void res.json({ success: false, errorReason: 'payer_is_not_a_registered_agent_wallet' });
      res.json(await facilitator.settle(paymentPayload, paymentRequirements));
    } catch (err) {
      res.json({ success: false, errorReason: String((err as Error).message ?? err) });
    }
  });

  app.post('/facilitator/audit/refusal', async (req, res) => {
    const { tokenId, itemId, reason } = req.body as { tokenId?: string; itemId?: string; reason?: string };
    if (!tokenId || !/^\d+$/.test(tokenId) || !itemId || itemId.length > 64 || !reason || !REASONS.has(reason)) {
      return void res.status(400).json({ error: 'invalid_refusal' });
    }
    try {
      const status = await registry<{ exists: boolean }>('is_active', { token_id: tokenId });
      if (!status.exists) return void res.status(404).json({ error: 'unknown_agent' });
      const transaction = await inOrder(() => writeAuditRecord(sponsor, { v: 1, t: 'refused', a: tokenId, i: itemId, r: reason }));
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
    const items = (await (await fetch(`${merchantUrl}/items`)).json()) as { id: string; name: string }[];
    itemCache = { at: Date.now(), names: Object.fromEntries(items.map((i) => [i.id, i.name])) };
    return itemCache.names;
  };
  const shopNames = {
    [account('merchantOutside').address]: 'Kite & Pebble',
    [account('merchantFamily').address]: 'Family shop',
    [account('treasury').address]: 'Family treasury',
  };
  app.use(familyRoutes({ sponsor, shopNames, itemNames }));
  app.use(shopRoutes());
  app.use(createAgentRoutes());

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
