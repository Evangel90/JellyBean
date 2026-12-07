// The family's own shop: things and treats a parent sells to their children's agents.
// It is served by this API but it is a shop like any other. Every sale goes through the same merchant
// guard as an outside shop, so the badge check, the on-chain rules, the signed refusal record and the
// x402 payment are identical. The only extra here is the parent's catalogue and the list of orders.
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Router, type Request } from 'express';
import type { PaymentPayload } from '@x402/core/types';
import { account, decodeHeader, explorerTx, memoFromPayment, simulatedProofAllowed } from '@jellybean/concordium';
import { sell, type Item } from '@jellybean/guard';
import { clearCache, profileOf } from './family.ts';
import { currentFamily, stateFile } from './family-context.ts';
import { fail } from './shared.ts';

export type FamilyItemKind = 'thing' | 'treat';

/** Pictures the web app can draw. A catalogue entry names one of them. */
export const PICTURES = ['book', 'comic', 'screen', 'film', 'bell', 'ball', 'game', 'sweet', 'star', 'gift', 'paint', 'bike'] as const;
type Picture = (typeof PICTURES)[number];

interface StoredItem {
  id: string;
  name: string;
  priceMicroCcd: string;
  minAge?: number;
  kind: FamilyItemKind;
  picture: Picture;
  active: boolean;
}

interface StoredOrder {
  id: string;
  itemId: string;
  /** Name and price as they were when it was bought, so later edits do not rewrite history. */
  itemName: string;
  priceMicroCcd: string;
  tokenId: string;
  transaction: string;
  time: string;
  fulfilled: boolean;
  fulfilledAt?: string;
}

interface Store {
  items: StoredItem[];
  orders: StoredOrder[];
}

/** The current family's catalogue and orders. The shop's account is shared; the shelf is not. */
const shopFile = () => stateFile('familyshop.json');
/** The most one item may cost: 100 CCD. */
const MAX_PRICE = 100_000_000n;
const MAX_ITEMS = 200;

const SEED: StoredItem[] = [
  { id: 'story-book', name: 'Story book', priceMicroCcd: '1000000', kind: 'thing', picture: 'book', active: true },
  { id: 'screen-time-30', name: '30 minutes of extra screen time', priceMicroCcd: '500000', kind: 'treat', picture: 'screen', active: true },
  { id: 'friday-film', name: 'Choose Friday’s film', priceMicroCcd: '800000', kind: 'treat', picture: 'film', active: true },
  { id: 'comic-13', name: 'Comic for ages 13+', priceMicroCcd: '1500000', minAge: 13, kind: 'thing', picture: 'comic', active: true },
  { id: 'bike-bell', name: 'Bike bell', priceMicroCcd: '3000000', kind: 'thing', picture: 'bell', active: true },
];

function save(store: Store): void {
  const tmp = join(currentFamily().dir, `.familyshop.${process.pid}.tmp`);
  writeFileSync(tmp, JSON.stringify(store, null, 2), { mode: 0o600 });
  renameSync(tmp, shopFile());
}

function load(): Store {
  if (!existsSync(shopFile())) save({ items: SEED, orders: [] });
  const raw = JSON.parse(readFileSync(shopFile(), 'utf8')) as Partial<Store>;
  return { items: Array.isArray(raw.items) ? raw.items : [], orders: Array.isArray(raw.orders) ? raw.orders : [] };
}

/** What anyone may see of an item. Same fields as an outside shop's catalogue, plus kind and picture. */
const publicItem = (i: StoredItem) => ({
  id: i.id,
  name: i.name,
  priceMicroCcd: i.priceMicroCcd,
  minAge: i.minAge ?? null,
  kind: i.kind,
  picture: i.picture,
  note: i.kind === 'treat' ? 'Treat' : undefined,
});

/** The items on the shelf right now. */
export const familyItems = () => load().items.filter((i) => i.active).map(publicItem);

/** Item id -> name for every item the shop has ever listed, so old timeline rows keep their names. */
export const familyItemNames = (): Record<string, string> => Object.fromEntries(load().items.map((i) => [i.id, i.name]));

class Invalid extends Error {}

/** Whole CCD amounts arrive as microCCD digits. Anything else is refused. */
function readPrice(value: unknown): string {
  const text = typeof value === 'number' && Number.isSafeInteger(value) ? String(value) : value;
  if (typeof text !== 'string' || !/^\d{1,12}$/.test(text)) throw new Invalid('priceMicroCcd must be a whole number of microCCD');
  const micro = BigInt(text);
  if (micro <= 0n) throw new Invalid('The price must be above 0');
  if (micro > MAX_PRICE) throw new Invalid('The price can be at most 100 CCD');
  return micro.toString();
}

const FIELDS = ['name', 'priceMicroCcd', 'minAge', 'kind', 'picture', 'active'];

/** Checks the fields a parent sent. With `partial` only the fields present are checked and returned. */
function readItem(body: unknown, partial: boolean): Partial<Omit<StoredItem, 'id' | 'minAge'>> & { minAge?: number | null } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Invalid('Send the item as a JSON object');
  const input = body as Record<string, unknown>;
  const unknown = Object.keys(input).find((key) => !FIELDS.includes(key));
  if (unknown) throw new Invalid(`Unknown field: ${unknown.slice(0, 30)}`);
  const out: ReturnType<typeof readItem> = {};

  if (!partial || 'name' in input) {
    const name = typeof input.name === 'string' ? input.name.replace(/\s+/g, ' ').trim() : '';
    if (name.length < 1 || [...name].length > 40) throw new Invalid('The name must be 1 to 40 characters');
    out.name = name;
  }
  if (!partial || 'priceMicroCcd' in input) out.priceMicroCcd = readPrice(input.priceMicroCcd);
  if ('minAge' in input) {
    const age = input.minAge;
    if (age === null) out.minAge = null;
    else if (typeof age !== 'number' || !Number.isInteger(age) || age < 0 || age > 18) throw new Invalid('The minimum age must be a whole number from 0 to 18');
    // Age 0 is "no age limit": the guard is not asked to check a band at all.
    else out.minAge = age === 0 ? null : age;
  }
  if (!partial || 'kind' in input) {
    if (input.kind !== 'thing' && input.kind !== 'treat') throw new Invalid('kind must be "thing" or "treat"');
    out.kind = input.kind;
  }
  if ('picture' in input) {
    if (typeof input.picture !== 'string' || !(PICTURES as readonly string[]).includes(input.picture)) throw new Invalid(`picture must be one of: ${PICTURES.join(', ')}`);
    out.picture = input.picture as Picture;
  }
  if ('active' in input) {
    if (typeof input.active !== 'boolean') throw new Invalid('active must be true or false');
    out.active = input.active;
  }
  return out;
}

/** A short id from the name. It travels in the payment memo, which is small, so it is kept short. */
function newId(name: string, taken: Set<string>): string {
  const slug = name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 18).replace(/-+$/, '');
  const base = slug || 'item';
  if (!taken.has(base)) return base;
  for (let n = 2; n < 1000; n += 1) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
  return `${base}-${randomUUID().slice(0, 6)}`;
}

/** Adds a delivered purchase to the current family's orders. Used by demo sandboxes, whose purchases never reach the shop's route. */
export function recordFamilyOrder(order: { itemId: string; tokenId: string; transaction: string }): void {
  const store = load();
  const item = store.items.find((i) => i.id === order.itemId);
  if (!item || store.orders.some((o) => o.transaction === order.transaction)) return;
  store.orders.push({
    id: randomUUID().slice(0, 8),
    itemId: item.id,
    itemName: item.name,
    priceMicroCcd: item.priceMicroCcd,
    tokenId: order.tokenId,
    transaction: order.transaction,
    time: new Date().toISOString(),
    fulfilled: false,
  });
  save(store);
}

export function familyShopRoutes() {
  const router = Router();
  const merchant = account('merchantFamily');
  const port = Number(process.env.PORT ?? 4020);

  const guarded = sell(
    // Paid to, and refusals signed by, the family shop's own account. The facilitator is this same API.
    {
      payTo: merchant.address,
      signer: merchant,
      facilitatorUrl: `http://localhost:${port}/facilitator`,
      // Same switches as the outside shop: require a verified adult, and whether a simulated proof counts.
      requireAdultProof: process.env.REQUIRE_ADULT_PROOF === '1',
      allowSimulatedProof: simulatedProofAllowed(),
    },
    (req: Request): Item | undefined => {
      const item = load().items.find((i) => i.active && i.id === req.params.id);
      return item ? { id: item.id, name: item.name, priceMicroCcd: BigInt(item.priceMicroCcd), minAge: item.minAge } : undefined;
    },
    (item) => `Order received: ${item.name}`,
  );

  /** Adds a delivered purchase to the orders list. The guard has already matched the memo to the agent. */
  function recordOrder(req: Request, body: { item?: { id?: string }; receipt?: { transaction?: string } }): void {
    const transaction = body.receipt?.transaction;
    const memo = memoFromPayment(decodeHeader<PaymentPayload>(req.header('payment-signature') ?? '') as PaymentPayload);
    if (!transaction || !memo?.a) return;
    const store = load();
    if (store.orders.some((o) => o.transaction === transaction)) return;
    const item = store.items.find((i) => i.id === body.item?.id);
    if (!item) return;
    store.orders.push({
      id: randomUUID().slice(0, 8),
      itemId: item.id,
      itemName: item.name,
      priceMicroCcd: item.priceMicroCcd,
      tokenId: String(memo.a),
      transaction,
      time: new Date().toISOString(),
      fulfilled: false,
    });
    save(store);
  }

  router.get('/familyshop/items', (_req, res) => {
    try {
      res.json(familyItems());
    } catch (err) {
      fail(res, err);
    }
  });

  router.get('/familyshop/items/:id', (req, res, next) => {
    // The guard answers by itself. We only watch its answer go out: a delivery becomes an order, and
    // either a sale or a refusal means balances and timelines have changed.
    const send = res.json.bind(res);
    res.json = (body: any) => {
      try {
        if (res.statusCode === 200 && body?.receipt?.transaction) recordOrder(req, body);
        if (res.statusCode === 200 || res.statusCode === 403) clearCache();
      } catch (err) {
        // The payment has settled on chain; a failed write here must not turn the answer into an error.
        console.error('family shop: could not record the order:', err);
      }
      return send(body);
    };
    return guarded(req, res, next);
  });

  // ---- The parent's side ----

  router.get('/familyshop/manage', (_req, res) => {
    try {
      const store = load();
      const sold = new Map<string, number>();
      for (const order of store.orders) sold.set(order.itemId, (sold.get(order.itemId) ?? 0) + 1);
      res.json({
        shop: { id: 'family', name: 'Family shop', address: merchant.address },
        pictures: PICTURES,
        items: store.items.map((i) => ({ ...publicItem(i), active: i.active, sold: sold.get(i.id) ?? 0 })),
        orders: [...store.orders]
          .sort((a, b) => b.time.localeCompare(a.time))
          .map((o) => {
            const profile = profileOf(o.tokenId);
            return { ...o, explorerUrl: explorerTx(o.transaction), profile: { child: profile.child, agent: profile.agent, avatar: profile.avatar } };
          }),
      });
    } catch (err) {
      fail(res, err);
    }
  });

  const answer = (res: import('express').Response, err: unknown) => {
    if (err instanceof Invalid) return void res.status(400).json({ error: err.message });
    fail(res, err);
  };

  router.post('/familyshop/items', (req, res) => {
    try {
      const fields = readItem(req.body, false);
      const store = load();
      if (store.items.length >= MAX_ITEMS) return void res.status(409).json({ error: 'The shop is full. Edit an item you no longer sell instead.' });
      const item: StoredItem = {
        id: newId(fields.name!, new Set(store.items.map((i) => i.id))),
        name: fields.name!,
        priceMicroCcd: fields.priceMicroCcd!,
        ...(fields.minAge != null ? { minAge: fields.minAge } : {}),
        kind: fields.kind!,
        picture: fields.picture ?? (fields.kind === 'treat' ? 'star' : 'gift'),
        active: fields.active ?? true,
      };
      store.items.push(item);
      save(store);
      res.status(201).json({ item: { ...publicItem(item), active: item.active, sold: 0 } });
    } catch (err) {
      answer(res, err);
    }
  });

  router.put('/familyshop/items/:id', (req, res) => {
    try {
      const fields = readItem(req.body, true);
      const store = load();
      const item = store.items.find((i) => i.id === req.params.id);
      if (!item) return void res.status(404).json({ error: 'unknown_item' });
      const { minAge, ...rest } = fields;
      Object.assign(item, rest);
      if (minAge === null) delete item.minAge;
      else if (minAge !== undefined) item.minAge = minAge;
      save(store);
      res.json({ item: { ...publicItem(item), active: item.active, sold: store.orders.filter((o) => o.itemId === item.id).length } });
    } catch (err) {
      answer(res, err);
    }
  });

  // Taking an item off the shelf keeps it, and its orders, in the records.
  router.delete('/familyshop/items/:id', (req, res) => {
    try {
      const store = load();
      const item = store.items.find((i) => i.id === req.params.id);
      if (!item) return void res.status(404).json({ error: 'unknown_item' });
      item.active = false;
      save(store);
      res.json({ item: { ...publicItem(item), active: false, sold: store.orders.filter((o) => o.itemId === item.id).length } });
    } catch (err) {
      answer(res, err);
    }
  });

  router.post('/familyshop/orders/:id/fulfilled', (req, res) => {
    try {
      const store = load();
      const order = store.orders.find((o) => o.id === req.params.id);
      if (!order) return void res.status(404).json({ error: 'unknown_order' });
      if (!order.fulfilled) {
        order.fulfilled = true;
        order.fulfilledAt = new Date().toISOString();
        save(store);
      }
      res.json({ order: { ...order, explorerUrl: explorerTx(order.transaction) } });
    } catch (err) {
      answer(res, err);
    }
  });

  return router;
}
