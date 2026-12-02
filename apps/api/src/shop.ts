// Buying on behalf of a child's agent.
// In development the API holds each agent's key (custodial) and pays for it. The shop still makes
// its own decision from the badge and the on-chain rules; this service cannot talk it into a sale.
import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { account, balanceOf, buyItem, explorerTx, loadState, registry } from '@jellybean/concordium';

interface ShopItem {
  id: string;
  name: string;
  priceMicroCcd: string;
  minAge: number | null;
  note?: string;
  description?: string;
}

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
  const parent = account('parent');
  // Same switch as the parent's rule changes: without it nobody's key is used on their behalf.
  const devSigner = process.env.NODE_ENV !== 'production' && process.env.JB_DEV_SIGNER !== '0';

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

  // One purchase at a time per paying account keeps its nonce in order.
  const tails = new Map<string, Promise<unknown>>();
  function inOrder<T>(address: string, job: () => Promise<T>): Promise<T> {
    const next = (tails.get(address) ?? Promise.resolve()).then(job, job);
    const tail = next.catch(() => undefined);
    tails.set(address, tail);
    void tail.then(() => tails.get(address) === tail && tails.delete(address));
    return next;
  }

  /** The dev account whose address is the agent's registered wallet, if this service holds it. */
  function heldAccount(wallet: string) {
    const name = Object.entries(loadState()?.accounts ?? {}).find(([, entry]) => entry.address === wallet)?.[0];
    return name ? account(name) : undefined;
  }

  router.get('/shops/outside/items', async (_req, res) => {
    try {
      res.json({ shop: { id: 'outside', name: 'Kite & Pebble' }, items: await outsideItems() });
    } catch (err) {
      fail(res, err);
    }
  });

  /** Runs one purchase to its end. Never throws: the answer is always a status and a JSON body. */
  async function purchase(tokenId: string, itemId: string): Promise<{ status: number; body: Record<string, unknown> }> {
    try {
      const item = (await outsideItems()).find((i) => i.id === itemId);
      if (!item) return { status: 404, body: { error: 'unknown_item' } };

      const record = await registry<RegistryRecord | null>('agent_of', { token_id: tokenId });
      if (!record) return { status: 404, body: { error: 'not_found' } };
      if (record.owner_account !== parent.address) return { status: 403, body: { error: 'not_your_agent' } };
      if (!record.agent_wallet || !record.token_address) return { status: 409, body: { error: 'agent_has_no_wallet' } };
      const agent = heldAccount(record.agent_wallet);
      if (!agent) return { status: 409, body: { error: 'agent_key_not_held' } };

      const result = await inOrder(agent.address, () =>
        buyItem({ url: `${merchantUrl}/items/${encodeURIComponent(item.id)}`, agent, badge: record.token_address!, tokenId }),
      );

      if (result.outcome === 'bought') {
        // The jar after paying, so the child's screen need not wait for the cached view to catch up.
        const balanceMicroCcd = await balanceOf(agent.address).then(String, () => null);
        return { status: 200, body: { outcome: 'bought', transaction: result.transaction, explorerUrl: explorerTx(result.transaction), item, balanceMicroCcd } };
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
    const body = (req.body ?? {}) as { itemId?: unknown };
    const itemId = body.itemId;
    if (!/^\d{1,12}$/.test(tokenId)) return void res.status(400).json({ error: 'invalid_token_id' });
    if (typeof itemId !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(itemId) || Object.keys(body).length !== 1) {
      return void res.status(400).json({ error: 'invalid_request' });
    }
    if (!devSigner) return void res.status(403).json({ error: 'agent_keys_not_held_here' });

    if (/\brespond-async\b/i.test(req.header('prefer') ?? '')) {
      sweep();
      if (tickets.size >= MAX_TICKETS) return void res.status(503).json({ error: 'too_many_purchases_in_progress' });
      const purchaseId = randomUUID();
      const ticket: { at: number; tokenId: string; answer?: { status: number; body: Record<string, unknown> } } = { at: Date.now(), tokenId };
      tickets.set(purchaseId, ticket);
      void purchase(tokenId, itemId).then((answer) => {
        ticket.answer = answer;
      });
      return void res.status(202).json({ status: 'pending', purchaseId });
    }

    const answer = await purchase(tokenId, itemId);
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
