// What the child's agent can do during a conversation. Every tool calls this same API over HTTP, the
// way any other client would, so the agent has no shortcut around the shop's or the parent's checks.
// The agent has no tool that reads or changes its rules: it learns about them by being refused.

export type ShopId = 'outside' | 'family';

export interface ShopItem {
  id: string;
  shop: ShopId;
  shopName: string;
  name: string;
  priceMicroCcd: string;
  minAge: number | null;
  note?: string;
}

export interface Lesson {
  id: string;
  title: string;
  summary?: string;
  steps?: number;
  rewardMicroCcd?: string;
  status: 'todo' | 'done';
}

export interface Goal {
  id: string;
  name: string;
  picture?: string;
  targetMicroCcd: string;
  savedMicroCcd: string;
  mineMicroCcd?: string;
  status?: string;
}

export type BuyResult =
  | { outcome: 'bought'; transaction: string; explorerUrl: string; item: ShopItem; balanceMicroCcd: string | null }
  | { outcome: 'refused'; reason: string; detail?: string; auditUrl: string | null; item: ShopItem }
  /** Nothing was decided. `unsure` means a payment may have gone out anyway. */
  | { outcome: 'failed'; error: string; unsure: boolean; item: ShopItem };

export type ContributeResult =
  | { outcome: 'saved'; goal?: Goal; balanceMicroCcd?: string | null; transaction?: string; explorerUrl?: string }
  | { outcome: 'pending' }
  | { outcome: 'unavailable' }
  | { outcome: 'failed'; error: string };

export interface Toolbox {
  getBalance(): Promise<{ balanceMicroCcd: string }>;
  /** Items from every shop that answered. `missing` names shops that did not. */
  listShop(): Promise<{ items: ShopItem[]; missing: string[] }>;
  buyItem(item: ShopItem): Promise<BuyResult>;
  /** `null` when lessons are not available on this server. */
  listLessons(): Promise<Lesson[] | null>;
  /** `null` when goals are not available on this server. */
  listGoals(): Promise<Goal[] | null>;
  contributeToGoal(goalId: string, amountMicroCcd: string): Promise<ContributeResult>;
}

const POLL_MS = 2_000;
const PURCHASE_GIVE_UP_MS = 4 * 60_000;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const isAmount = (value: unknown): boolean => /^\d{1,15}$/.test(String(value));
const text = (value: unknown): string | undefined => (typeof value === 'string' && value ? value : undefined);

interface Answer {
  status: number;
  body: Record<string, unknown> | null;
}

async function send(url: string, init?: RequestInit, timeoutMs = 20_000): Promise<Answer> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  return { status: res.status, body: body && typeof body === 'object' ? body : null };
}

function readItems(body: Record<string, unknown> | null, shop: ShopId, fallbackName: string): ShopItem[] {
  const shopName = text((body?.shop as { name?: unknown } | undefined)?.name) ?? fallbackName;
  const list = Array.isArray(body?.items) ? (body.items as Record<string, unknown>[]) : [];
  return list
    .filter((i) => i && typeof i.id === 'string' && typeof i.name === 'string' && isAmount(i.priceMicroCcd))
    .map((i) => ({
      id: i.id as string,
      shop,
      shopName,
      name: i.name as string,
      priceMicroCcd: String(i.priceMicroCcd),
      minAge: typeof i.minAge === 'number' ? i.minAge : null,
      note: text(i.note),
    }));
}

function readLesson(l: Record<string, unknown>): Lesson {
  return {
    id: l.id as string,
    title: l.title as string,
    summary: text(l.summary),
    steps: typeof l.steps === 'number' ? l.steps : Array.isArray(l.steps) ? l.steps.length : undefined,
    rewardMicroCcd: isAmount(l.rewardMicroCcd) ? String(l.rewardMicroCcd) : undefined,
    status: l.status === 'done' ? 'done' : 'todo',
  };
}

function readGoal(g: Record<string, unknown>): Goal {
  return {
    id: g.id as string,
    name: g.name as string,
    picture: text(g.picture),
    targetMicroCcd: String(g.targetMicroCcd),
    savedMicroCcd: isAmount(g.savedMicroCcd) ? String(g.savedMicroCcd) : '0',
    mineMicroCcd: isAmount(g.mineMicroCcd) ? String(g.mineMicroCcd) : undefined,
    status: text(g.status),
  };
}

const isGoal = (g: unknown): g is Record<string, unknown> =>
  Boolean(g) && typeof (g as Record<string, unknown>).id === 'string' && typeof (g as Record<string, unknown>).name === 'string' && isAmount((g as Record<string, unknown>).targetMicroCcd);

/**
 * The tools for one agent, talking to the API at `base` (for example http://localhost:4020).
 * `headers` go on every call: the API needs them to know which family the agent belongs to.
 */
export function httpToolbox(base: string, tokenId: string, headers: Record<string, string> = {}): Toolbox {
  const agentUrl = `${base}/agents/${encodeURIComponent(tokenId)}`;
  const call = (url: string, init?: RequestInit, timeoutMs?: number) => send(url, { ...init, headers: { ...headers, ...(init?.headers as Record<string, string> | undefined) } }, timeoutMs);
  const post = (url: string, body: unknown, extra: Record<string, string> = {}, timeoutMs?: number) =>
    call(url, { method: 'POST', headers: { 'content-type': 'application/json', ...extra }, body: JSON.stringify(body) }, timeoutMs);

  return {
    async getBalance() {
      const { status, body } = await call(agentUrl);
      if (status !== 200 || !isAmount(body?.balanceMicroCcd)) throw new Error(`The jar could not be read (HTTP ${status})`);
      return { balanceMicroCcd: String(body!.balanceMicroCcd) };
    },

    async listShop() {
      const shops: [ShopId, string][] = [['outside', 'Kite & Pebble'], ['family', 'Family shop']];
      const items: ShopItem[] = [];
      const missing: string[] = [];
      await Promise.all(
        shops.map(async ([shop, name]) => {
          try {
            const { status, body } = await call(`${base}/shops/${shop}/items`);
            if (status === 200) items.push(...readItems(body, shop, name));
            // The family shop may not exist on this server: that is not worth mentioning to a child.
            else if (shop !== 'family' || status !== 404) missing.push(name);
          } catch {
            missing.push(name);
          }
        }),
      );
      items.sort((a, b) => (a.shop === b.shop ? 0 : a.shop === 'family' ? -1 : 1));
      return { items, missing };
    },

    async buyItem(item) {
      // The outside shop's route takes the item alone; the family shop is chosen by name.
      const body = item.shop === 'outside' ? { itemId: item.id } : { itemId: item.id, shop: item.shop };
      let first: Answer;
      try {
        first = await post(`${agentUrl}/buy`, body, { prefer: 'respond-async' });
      } catch (err) {
        return { outcome: 'failed', error: (err as Error).message, unsure: false, item };
      }
      if (first.status !== 202) return settle(first.status, first.body, item);
      const ticket = text(first.body?.purchaseId) ?? text(first.body?.id);
      if (!ticket) return { outcome: 'failed', error: 'The purchase was started but could not be followed', unsure: true, item };

      const started = Date.now();
      let misses = 0;
      while (Date.now() - started < PURCHASE_GIVE_UP_MS) {
        await wait(POLL_MS);
        try {
          const poll = await call(`${agentUrl}/purchases/${encodeURIComponent(ticket)}`);
          if (poll.status === 200 && poll.body?.status === 'done') {
            return settle(Number(poll.body.httpStatus ?? 200), (poll.body.result ?? null) as Record<string, unknown> | null, item);
          }
          if (poll.status === 200 && poll.body?.status === 'pending') {
            misses = 0;
            continue;
          }
          if (poll.status === 404) break;
        } catch {
          // A slow answer while waiting; the purchase carries on without us.
        }
        if (++misses >= 6) break;
      }
      return { outcome: 'failed', error: 'We lost track of this purchase', unsure: true, item };
    },

    async listLessons() {
      try {
        const { status, body } = await call(`${base}/lessons?agent=${encodeURIComponent(tokenId)}`);
        if (status !== 200 || !Array.isArray(body?.lessons)) return null;
        return (body.lessons as Record<string, unknown>[])
          .filter((l) => l && typeof l.id === 'string' && typeof l.title === 'string' && l.enabled !== false)
          .map(readLesson);
      } catch {
        return null;
      }
    },

    async listGoals() {
      try {
        const { status, body } = await call(`${base}/goals?agent=${encodeURIComponent(tokenId)}`);
        if (status !== 200 || !Array.isArray(body?.goals)) return null;
        return (body.goals as unknown[]).filter(isGoal).map(readGoal);
      } catch {
        return null;
      }
    },

    async contributeToGoal(goalId, amountMicroCcd) {
      const read = (status: number, body: Record<string, unknown> | null): ContributeResult => {
        if (status < 200 || status >= 300) return { outcome: 'failed', error: text(body?.message) ?? text(body?.error) ?? `HTTP ${status}` };
        return {
          outcome: 'saved',
          goal: isGoal(body?.goal) ? readGoal(body.goal) : undefined,
          balanceMicroCcd: isAmount(body?.balanceMicroCcd) ? String(body!.balanceMicroCcd) : null,
          transaction: text(body?.transaction),
          explorerUrl: text(body?.explorerUrl),
        };
      };
      try {
        const first = await post(`${agentUrl}/goals/${encodeURIComponent(goalId)}/contribute`, { amountMicroCcd }, {}, 60_000);
        // A bare 404 means this server has no goals at all.
        if (first.status === 404 && first.body?.error === undefined) return { outcome: 'unavailable' };
        if (first.status !== 202) return read(first.status, first.body);
        // A transfer takes 10 to 35 seconds, so the goals module hands back a job to ask about.
        const job = text(first.body?.id);
        if (!job) return { outcome: 'pending' };
        const started = Date.now();
        while (Date.now() - started < 2 * 60_000) {
          await wait(POLL_MS);
          const poll = await call(`${base}/goals/jobs/${encodeURIComponent(job)}`).catch(() => null);
          if (poll?.status === 200 && poll.body?.status === 'done') {
            return read(Number(poll.body.httpStatus ?? 200), (poll.body.result ?? null) as Record<string, unknown> | null);
          }
          if (poll?.status === 404) break;
        }
        return { outcome: 'pending' };
      } catch (err) {
        return { outcome: 'failed', error: (err as Error).message };
      }
    },
  };
}

function settle(status: number, body: Record<string, unknown> | null, item: ShopItem): BuyResult {
  if (status >= 200 && status < 300 && body?.outcome === 'bought' && typeof body.transaction === 'string') {
    return {
      outcome: 'bought',
      transaction: body.transaction,
      explorerUrl: text(body.explorerUrl) ?? '',
      item,
      balanceMicroCcd: isAmount(body.balanceMicroCcd) ? String(body.balanceMicroCcd) : null,
    };
  }
  if (status >= 200 && status < 300 && body?.outcome === 'refused') {
    return { outcome: 'refused', reason: text(body.reason) ?? 'refused', detail: text(body.detail), auditUrl: text(body.auditUrl) ?? null, item };
  }
  // A 4xx answer is decided before any payment is built. A 5xx can come from the middle of one.
  return { outcome: 'failed', error: text(body?.error) ?? `HTTP ${status}`, unsure: !(status >= 400 && status < 500), item };
}
