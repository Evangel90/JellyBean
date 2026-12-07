// Buying on behalf of a child's agent.
// In development the API holds each agent's key (custodial) and pays for it. The shop still makes
// its own decision from the badge and the on-chain rules; this service cannot talk it into a sale.
import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { accountByAddress, balanceOf, buyItem, explorerTx, registry, simLedger } from '@jellybean/concordium';
import { EVM_PAY, buyItemEvm, evmTxUrl, usdc, usdcBalanceOf } from '@jellybean/evm';
import { clearCache } from './family.ts';
import { familyItems } from './familyshop.ts';
import { currentFamily } from './family-context.ts';
import { canSign, inOrder } from './shared.ts';
import { simulatedBuy, simulatedBuyEvm } from './sandbox-shop.ts';

interface ShopItem {
  id: string;
  name: string;
  priceMicroCcd: string;
  minAge: number | null;
  note?: string;
  description?: string;
  /** Family shop items only: 'thing' or 'treat', and which picture to draw. */
  kind?: string;
  picture?: string;
}

type ShopId = 'outside' | 'family';
const SHOPS: Record<ShopId, { id: ShopId; name: string }> = {
  outside: { id: 'outside', name: 'Kite & Pebble' },
  family: { id: 'family', name: 'Family shop' },
};

interface RegistryRecord {
  token_id: string | number;
  token_address?: string;
  owner_account: string;
  agent_wallet: string | null;
  status: string;
}

const CATALOGUE_FRESH_MS = 30_000;

export function shopRoutes() {
  const router = Router();
  const merchantUrl = (process.env.OUTSIDE_MERCHANT_URL ?? 'http://localhost:4021').replace(/\/+$/, '');
  // The family shop is served by this same API. The agent still reaches it over HTTP with its badge,
  // exactly as it reaches an outside shop, so the shop's guard makes the decision.
  const familyUrl = `http://localhost:${Number(process.env.PORT ?? 4020)}/familyshop`;
  const parent = currentFamily().owner;

  const fail = (res: import('express').Response, err: unknown) => {
    console.error('upstream failure:', err);
    res.status(502).json({ error: String((err as Error).message ?? err) });
  };

  // The shop's public catalogue, held briefly so a page of products is one upstream call.
  let catalogue: { at: number; items: ShopItem[] } | undefined;
  async function outsideItems(): Promise<ShopItem[]> {
    if (catalogue && Date.now() - catalogue.at < CATALOGUE_FRESH_MS) return catalogue.items;
    let res: Response;
    try {
      res = await fetch(`${merchantUrl}/items`, { signal: AbortSignal.timeout(8_000) });
    } catch (err) {
      throw new Error(`The shop could not be reached (${(err as Error).message})`);
    }
    if (!res.ok) throw new Error(`The shop answered HTTP ${res.status}`);
    const body = (await res.json()) as unknown;
    if (!Array.isArray(body)) throw new Error('The shop sent a catalogue that could not be read');
    const items = body
      .filter((i): i is ShopItem => typeof i?.id === 'string' && typeof i?.name === 'string' && /^\d+$/.test(String(i?.priceMicroCcd)))
      .map((i) => ({
        id: i.id,
        name: i.name,
        priceMicroCcd: String(i.priceMicroCcd),
        minAge: typeof i.minAge === 'number' ? i.minAge : null,
        note: typeof i.note === 'string' ? i.note : undefined,
        description: typeof i.description === 'string' ? i.description : undefined,
      }));
    catalogue = { at: Date.now(), items };
    return items;
  }

  /** The dev account whose address is the agent's registered wallet, if this service holds it. */
  function heldAccount(wallet: string) {
    return accountByAddress(wallet);
  }

  router.get('/shops/outside/items', async (_req, res) => {
    try {
      res.json({ shop: SHOPS.outside, items: await outsideItems() });
    } catch (err) {
      fail(res, err);
    }
  });

  router.get('/shops/family/items', (_req, res) => {
    try {
      res.json({ shop: SHOPS.family, items: familyItems() });
    } catch (err) {
      fail(res, err);
    }
  });

  /** Runs one purchase to its end. Never throws: the answer is always a status and a JSON body. */
  async function purchase(tokenId: string, itemId: string, shopId: ShopId, chain: 'concordium' | 'ethereum' = 'concordium'): Promise<{ status: number; body: Record<string, unknown> }> {
    try {
      const shop = SHOPS[shopId];
      const item: ShopItem | undefined = (shopId === 'family' ? familyItems() : await outsideItems()).find((i) => i.id === itemId);
      if (!item) return { status: 404, body: { error: 'unknown_item' } };

      const record = await registry<RegistryRecord | null>('agent_of', { token_id: tokenId });
      if (!record) return { status: 404, body: { error: 'not_found' } };
      if (record.owner_account !== parent.address) return { status: 403, body: { error: 'not_your_agent' } };
      if (!record.agent_wallet || !record.token_address) return { status: 409, body: { error: 'agent_has_no_wallet' } };
      const agent = heldAccount(record.agent_wallet);
      if (!agent) return { status: 409, body: { error: 'agent_key_not_held' } };

      // The same shop, paid in test USDC on the EVM chain from the agent's linked Ethereum address.
      // In a demo sandbox the purchase is decided and paid here, in the sandbox's simulated ledger (sandbox-shop.ts).
      const sandbox = simLedger() ? { shop: shopId, item, tokenId, badge: record.token_address, agent, merchantUrl } : null;
      if (chain === 'ethereum') {
        const paid = await inOrder(`evm:${tokenId}`, () =>
          sandbox
            ? simulatedBuyEvm(sandbox)
            : buyItemEvm({ url: `${merchantUrl}/evm/items/${encodeURIComponent(item.id)}`, tokenId, badge: record.token_address!, keysDir: currentFamily().dir }),
        );
        if (paid.outcome !== 'error') clearCache();
        const on = { chain: 'ethereum', network: EVM_PAY.network, chainName: EVM_PAY.name };
        if (paid.outcome === 'bought') {
          const usdcBalance = await usdcBalanceOf(paid.payer).then(String, () => null);
          return {
            status: 200,
            body: {
              outcome: 'bought', ...on, transaction: paid.transaction, explorerUrl: evmTxUrl(paid.transaction), paidUsdc: usdc(paid.amount), usdcBalance,
              // The record on the agent's Concordium account that points to the payment.
              auditTransaction: paid.auditTransaction ?? null, auditUrl: paid.auditTransaction ? explorerTx(paid.auditTransaction) : null, item, shop,
            },
          };
        }
        if (paid.outcome === 'refused') {
          return { status: 200, body: { outcome: 'refused', ...on, reason: paid.reason, detail: paid.detail, auditTransaction: paid.auditTransaction ?? null, auditUrl: paid.auditTransaction ? explorerTx(paid.auditTransaction) : null, item, shop } };
        }
        console.error('shop error (evm):', paid.status, paid.body);
        const why = (paid.body as { error?: string } | null)?.error;
        return { status: paid.status === 409 ? 409 : 502, body: { error: why ?? `The shop answered HTTP ${paid.status} and the purchase did not go through` } };
      }

      // Every family has its own shelf in the family shop, so the agent says whose shop it is buying from.
      const url = shopId === 'family' ? `${familyUrl}/items/${encodeURIComponent(item.id)}?family=${encodeURIComponent(currentFamily().id)}` : `${merchantUrl}/items/${encodeURIComponent(item.id)}`;
      const result = await inOrder(agent.address, () => (sandbox ? simulatedBuy(sandbox) : buyItem({ url, agent, badge: record.token_address!, tokenId })));
      // A sale moved money and a refusal wrote a record: either way the jar and the timeline are stale.
      if (result.outcome !== 'error') clearCache();

      if (result.outcome === 'bought') {
        // The jar after paying, so the child's screen need not wait for the cached view to catch up.
        const balanceMicroCcd = await balanceOf(agent.address).then(String, () => null);
        return { status: 200, body: { outcome: 'bought', transaction: result.transaction, explorerUrl: explorerTx(result.transaction), item, shop, balanceMicroCcd } };
      }
      if (result.outcome === 'refused') {
        return {
          status: 200,
          body: {
            outcome: 'refused',
            reason: result.reason,
            detail: result.detail,
            auditTransaction: result.auditTransaction ?? null,
            auditUrl: result.auditTransaction ? explorerTx(result.auditTransaction) : null,
            item,
            shop,
          },
        };
      }
      console.error('shop error:', result.status, result.body);
      return { status: 502, body: { error: `The shop answered HTTP ${result.status} and the purchase did not go through` } };
    } catch (err) {
      console.error('upstream failure:', err);
      return { status: 502, body: { error: String((err as Error).message ?? err) } };
    }
  }

  // A purchase takes about half a minute on testnet, longer than many proxies hold a request open.
  // A caller that sends "Prefer: respond-async" gets a ticket at once and asks for the answer below.
  const KEEP_MS = 15 * 60_000;
  const MAX_TICKETS = 500;
  const tickets = new Map<string, { at: number; tokenId: string; answer?: { status: number; body: Record<string, unknown> } }>();
  const sweep = () => {
    for (const [id, ticket] of tickets) if (Date.now() - ticket.at > KEEP_MS) tickets.delete(id);
  };

  router.post('/agents/:tokenId/buy', async (req, res) => {
    const tokenId = req.params.tokenId;
    const body = (req.body ?? {}) as { itemId?: unknown; shop?: unknown; chain?: unknown };
    const itemId = body.itemId;
    // Which shop to buy from. Left out, it is the outside shop, as before.
    const shopId = body.shop === undefined ? 'outside' : body.shop;
    if (!/^\d{1,12}$/.test(tokenId)) return void res.status(400).json({ error: 'invalid_token_id' });
    if (typeof itemId !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(itemId) || Object.keys(body).some((key) => key !== 'itemId' && key !== 'shop' && key !== 'chain')) {
      return void res.status(400).json({ error: 'invalid_request' });
    }
    if (shopId !== 'outside' && shopId !== 'family') return void res.status(400).json({ error: 'unknown_shop' });
    // Which chain to pay on. Left out, it is Concordium. Only the outside shop takes USDC on Ethereum.
    const chain = body.chain === undefined ? 'concordium' : body.chain;
    if (chain !== 'concordium' && chain !== 'ethereum') return void res.status(400).json({ error: 'unknown_chain' });
    if (chain === 'ethereum' && shopId !== 'outside') return void res.status(400).json({ error: 'shop_does_not_take_ethereum' });
    if (!canSign()) return void res.status(403).json({ error: 'agent_keys_not_held_here' });

    if (/\brespond-async\b/i.test(req.header('prefer') ?? '')) {
      sweep();
      if (tickets.size >= MAX_TICKETS) return void res.status(503).json({ error: 'too_many_purchases_in_progress' });
      const purchaseId = randomUUID();
      const ticket: { at: number; tokenId: string; answer?: { status: number; body: Record<string, unknown> } } = { at: Date.now(), tokenId };
      tickets.set(purchaseId, ticket);
      void purchase(tokenId, itemId, shopId, chain).then((answer) => {
        ticket.answer = answer;
      });
      return void res.status(202).json({ status: 'pending', purchaseId });
    }

    const answer = await purchase(tokenId, itemId, shopId, chain);
    res.status(answer.status).json(answer.body);
  });

  // The answer to a purchase started with "Prefer: respond-async". Kept for 15 minutes.
  router.get('/agents/:tokenId/purchases/:purchaseId', (req, res) => {
    const ticket = tickets.get(req.params.purchaseId);
    if (!ticket || ticket.tokenId !== req.params.tokenId) return void res.status(404).json({ error: 'unknown_purchase' });
    if (!ticket.answer) return void res.json({ status: 'pending' });
    // The purchase's own status travels in the body, so "no such ticket" and "no such agent" stay distinct.
    res.json({ status: 'done', httpStatus: ticket.answer.status, result: ticket.answer.body });
  });

  return router;
}
