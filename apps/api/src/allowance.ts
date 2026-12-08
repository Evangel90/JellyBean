// Weekly allowance, the family jar, and revoking an agent.
// The allowance amounts are private settings kept in .secrets/allowance.json; every payment is a memo
// transfer from the family jar, so the payout history is read back from chain.
import { randomBytes } from 'node:crypto';
import { chmodSync, closeSync, existsSync, openSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { Router } from 'express';
import {
  RULE_KEYS,
  WALLET_PROXY,
  account,
  accountByAddress,
  balanceOf as chainBalance,
  buildRequirements,
  client,
  createFacilitator,
  createMemoPayment,
  decodeMemo,
  explorerAccount,
  explorerTx,
  facilitatorExtra,
  getJson,
  getRule,
  registry,
  sendBuilt,
  transferWithMemo,
  walletRefusal,
  type BuiltCall,
  type JellyMemo,
} from '@jellybean/concordium';
import { balanceOf, cached, clearCache, findAgent, profileOf, viewOf } from './family.ts';
import { currentFamily, describedAs, stateFile } from './family-context.ts';
import { canSign, fail, inOrder, signing } from './shared.ts';

interface RegistryRecord {
  token_id: string | number;
  token_address?: string;
  owner_account: string;
  agent_wallet: string | null;
  status: string;
}

interface AllowanceEntry {
  /** Weekly amount in microCCD. "0" means the allowance is off. */
  weeklyMicroCcd: string;
  /** ISO week ("2026-W49") of the last weekly payout, or null if none yet. */
  lastPaidWeek: string | null;
  lastPaidTransaction?: string;
  /** Set just before a payout transfer is sent and removed once its result is known. */
  pending?: { week: string; at: string; amountMicroCcd: string };
}

interface RevokedEntry {
  /** The agent's account. The registry forgets it on revoke, so it is kept here for the sweep. */
  wallet: string | null;
  at: string;
  revokeTransaction?: string;
  sweepTransaction?: string;
  sweptMicroCcd?: string;
  /** True once there is nothing left to send back (returned, already empty, or the key is not held here). */
  sweepDone?: boolean;
}

interface Settings {
  agents: Record<string, AllowanceEntry>;
  revoked: Record<string, RevokedEntry>;
}

/** The current family's settings file. */
const settingsFile = () => stateFile('allowance.json');
/** Largest weekly allowance: 100 CCD. */
const MAX_WEEKLY = 100_000_000n;
const CHECK_EVERY_MS = 10 * 60_000;
const WEEK_MS = 7 * 86_400_000;
/** Payouts go out on Monday at this hour, UTC. */
const PAYOUT_HOUR_UTC = 8;
/** A transaction expires five minutes after it is built; after this an unconfirmed attempt cannot land any more. */
const ATTEMPT_DEAD_MS = 6 * 60_000;
/** Energy of a transfer with a short memo (measured on testnet: 537 to 544), rounded up. */
const TRANSFER_ENERGY = 560n;

function load(): Settings {
  const file = settingsFile();
  if (!existsSync(file)) return { agents: {}, revoked: {} };
  const raw = JSON.parse(readFileSync(file, 'utf8')) as Partial<Settings>;
  return { agents: raw.agents ?? {}, revoked: raw.revoked ?? {} };
}

const pause = (ms: number) => void Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/**
 * Read-modify-write in one synchronous step, written beside the file and renamed so a reader never
 * sees half of it. A lock file keeps a second API process (there can be more than one in development)
 * from writing in between, which is what makes "claim this week's payout" safe across processes.
 */
function update<T>(change: (settings: Settings) => T): T {
  const FILE = settingsFile();
  const LOCK = `${FILE}.lock`;
  let held = false;
  for (let attempt = 0; attempt < 150 && !held; attempt++) {
    try {
      closeSync(openSync(LOCK, 'wx', 0o600));
      held = true;
    } catch {
      // A lock is held for milliseconds; one this old was left behind by a process that died.
      try {
        if (Date.now() - statSync(LOCK).mtimeMs > 5_000) rmSync(LOCK, { force: true });
      } catch {
        // Gone already.
      }
      pause(20);
    }
  }
  if (!held) throw new Error('The allowance settings are locked by another process. Try again.');
  try {
    const settings = load();
    const result = change(settings);
    const tmp = `${FILE}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(settings, null, 2), { mode: 0o600 });
    chmodSync(tmp, 0o600);
    renameSync(tmp, FILE);
    return result;
  } finally {
    rmSync(LOCK, { force: true });
  }
}

/** ISO 8601 week of a moment, in UTC: "2026-W49". */
export function isoWeek(date: Date): string {
  const day = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  // The ISO year of a week is the year of its Thursday.
  day.setUTCDate(day.getUTCDate() + 4 - (day.getUTCDay() || 7));
  const week = Math.ceil(((day.getTime() - Date.UTC(day.getUTCFullYear(), 0, 1)) / 86_400_000 + 1) / 7);
  return `${day.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

/** Monday 08:00 UTC of the ISO week that holds this moment. */
export function payoutTimeOfWeek(date: Date): Date {
  const monday = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  monday.setUTCDate(monday.getUTCDate() + 1 - (monday.getUTCDay() || 7));
  monday.setUTCHours(PAYOUT_HOUR_UTC);
  return monday;
}

/** The next payout time that is still ahead. */
export function nextPayoutTime(now: Date): Date {
  const thisWeek = payoutTimeOfWeek(now);
  return thisWeek.getTime() > now.getTime() ? thisWeek : new Date(thisWeek.getTime() + WEEK_MS);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const message = (err: unknown) => String((err as Error)?.message ?? err);

/** Another module may be sending from the same account right now; a taken nonce is worth one more try. */
async function withNonceRetry<T>(send: () => Promise<T>): Promise<T> {
  try {
    return await send();
  } catch (err) {
    // A parent who said no in their wallet is not asked again.
    if (walletRefusal(err) || !/nonce|duplicate/i.test(message(err))) throw err;
    await sleep(4000);
    return send();
  }
}

/** What one transfer with a memo costs right now, from the chain's own exchange rates. */
async function transferFee(): Promise<bigint> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const p = (await client.getBlockChainParameters()) as any;
  const top = BigInt(p.euroPerEnergy.numerator) * BigInt(p.microGTUPerEuro.numerator);
  const bottom = BigInt(p.euroPerEnergy.denominator) * BigInt(p.microGTUPerEuro.denominator);
  return (TRANSFER_ENERGY * top) / bottom + 1n;
}

interface ProxyTx {
  id: number;
  blockTime: number;
  transactionHash: string;
  details: { type: string; outcome: string; memo?: string; transferAmount?: string; transferSource?: string; transferDestination?: string };
}

interface HistoryEntry {
  /** A payment out of the family jar, or what a revoked agent's account sent back. */
  kind: 'payout' | 'returned';
  tokenId: string;
  profile: { child: string; agent: string; avatar: string };
  /** The agent's account on the other end of the transfer. */
  wallet: string;
  amountMicroCcd: string;
  time: string;
  transaction: string;
  explorerUrl: string;
}

/** Allowance transfers on the family jar account, newest first. Same source as the agent timeline: the public history service. */
async function treasuryHistory(treasuryAddress: string, maxPages = 3): Promise<HistoryEntry[]> {
  const entries: HistoryEntry[] = [];
  let from: number | undefined;
  for (let page = 0; page < maxPages; page++) {
    const url = `${WALLET_PROXY}/v1/accTransactions/${treasuryAddress}?limit=100&order=descending${from ? `&from=${from}` : ''}`;
    const { transactions } = await getJson<{ transactions: ProxyTx[] }>(url, 2);
    for (const tx of transactions) {
      const d = tx.details;
      if (d.outcome !== 'success' || !d.memo || !d.transferAmount) continue;
      const memo = decodeMemo(d.memo);
      if (!memo || memo.t !== 'allowance' || !/^\d+$/.test(memo.a)) continue;
      const out = d.transferSource === treasuryAddress;
      // Money coming in only counts when it says it is a return; anyone can send the family jar a transfer.
      if (!out && !(d.transferDestination === treasuryAddress && memo.r === 'returned')) continue;
      entries.push({
        kind: out ? 'payout' : 'returned',
        tokenId: memo.a,
        profile: profileOf(memo.a),
        wallet: (out ? d.transferDestination : d.transferSource) ?? '',
        amountMicroCcd: d.transferAmount,
        time: new Date(tx.blockTime * 1000).toISOString(),
        transaction: tx.transactionHash,
        explorerUrl: explorerTx(tx.transactionHash),
      });
    }
    if (transactions.length < 100) break;
    from = transactions[transactions.length - 1].id;
  }
  return entries;
}

type PayoutOutcome = 'paid' | 'skipped' | 'failed';
interface PayoutResult {
  tokenId: string;
  profile: { child: string; agent: string; avatar: string };
  amountMicroCcd: string;
  outcome: PayoutOutcome;
  /** Why it was skipped or failed: already_paid, paused, revoked, not_your_agent, agent_has_no_wallet, treasury_too_low, payment_in_flight, could_not_confirm_last_attempt, error. */
  reason?: string;
  detail?: string;
  transaction?: string;
  explorerUrl?: string;
}
interface PayoutJob {
  id: string;
  status: 'pending' | 'done';
  trigger: 'manual' | 'schedule';
  week: string;
  startedAt: string;
  finishedAt?: string;
  results: PayoutResult[];
}

type StepStatus = 'pending' | 'running' | 'done' | 'skipped' | 'failed';
interface RevokeStep {
  key: 'revoke' | 'sweep';
  label: string;
  status: StepStatus;
  detail?: string;
  transaction?: string;
  explorerUrl?: string;
}
interface RevokeJob {
  id: string;
  tokenId: string;
  status: 'pending' | 'done' | 'failed';
  steps: RevokeStep[];
  sweptMicroCcd?: string;
  error?: string;
  at: number;
}

export function allowanceRoutes() {
  const router = Router();
  const parent = currentFamily().owner;
  const treasury = currentFamily().jar;
  const asParent = <T>(job: () => Promise<T>) => inOrder(parent.address, job);
  const asTreasury = <T>(job: () => Promise<T>) => inOrder(treasury.address, job);

  const KEEP_MS = 60 * 60_000;
  const payouts = new Map<string, PayoutJob>();
  const revokes = new Map<string, RevokeJob>();
  const sweepJobs = () => {
    const old = Date.now() - KEEP_MS;
    for (const [id, job] of payouts) if (job.status === 'done' && Date.parse(job.startedAt) < old) payouts.delete(id);
    for (const [id, job] of revokes) if (job.status !== 'pending' && job.at < old) revokes.delete(id);
  };
  const revoking = (tokenId: string) => [...revokes.values()].some((job) => job.tokenId === tokenId && job.status === 'pending');

  const feeEstimate = () =>
    cached('transfer-fee', transferFee).catch((err) => {
      console.error('fee estimate unavailable:', message(err));
      return null;
    });

  // The history service is sometimes unreachable or slow. The rest of the page is still useful, so
  // this gives up after a few seconds and the page says the history could not be read.
  const history = () =>
    Promise.race([
      cached('treasury-history', () => treasuryHistory(treasury.address)),
      sleep(12_000).then(() => {
        throw new Error('the history service took too long');
      }),
    ]).catch((err) => {
      console.error('treasury history unavailable:', message(err));
      return null;
    });

  const allowanceOf = (settings: Settings, tokenId: string) => settings.agents[tokenId] ?? { weeklyMicroCcd: '0', lastPaidWeek: null };

  /** off: no allowance. paid: this week's has gone out. due: waiting for the next payout run. */
  const statusOf = (agentStatus: string, entry: AllowanceEntry, week: string) =>
    agentStatus === 'revoked' ? 'revoked' : BigInt(entry.weeklyMicroCcd) === 0n ? 'off' : agentStatus === 'paused' ? 'paused' : entry.lastPaidWeek === week ? 'paid' : 'due';

  router.get('/treasury', async (_req, res) => {
    try {
      const now = new Date();
      const week = isoWeek(now);
      const { agents } = await cached('owned', () => registry<{ agents: RegistryRecord[] }>('agents_by_owner', { owner_account: parent.address }));
      const [views, balanceMicroCcd, entries, fee] = await Promise.all([
        Promise.all(agents.map(viewOf)),
        cached('treasury', () => balanceOf(treasury.address)),
        history(),
        feeEstimate(),
      ]);
      const settings = load();
      const rows = views.map((view) => {
        const entry = allowanceOf(settings, view.tokenId);
        return {
          tokenId: view.tokenId,
          profile: view.profile,
          agentStatus: view.status,
          weeklyMicroCcd: entry.weeklyMicroCcd,
          lastPaidWeek: entry.lastPaidWeek,
          status: statusOf(view.status, entry, week),
        };
      });
      const sum = (list: typeof rows) => list.reduce((total, row) => total + BigInt(row.weeklyMicroCcd), 0n);
      const counted = rows.filter((row) => row.status !== 'revoked' && row.status !== 'off');
      const total = sum(counted);
      // Each payout is its own transfer and the family jar pays that transfer's fee, so the fee is part of a week's cost.
      const weeklyCost = total + BigInt(counted.length) * (fee ?? 0n);
      const weeksCovered = weeklyCost > 0n ? Number(BigInt(balanceMicroCcd) / weeklyCost) : null;
      res.json({
        address: treasury.address,
        explorerUrl: explorerAccount(treasury.address),
        balanceMicroCcd,
        agents: rows,
        totalPerWeekMicroCcd: total.toString(),
        feePerPayoutMicroCcd: fee == null ? null : fee.toString(),
        weeklyCostMicroCcd: weeklyCost.toString(),
        weeksCovered,
        lowBalance: weeksCovered != null && weeksCovered < 2,
        currentWeek: week,
        nextPayoutAt: nextPayoutTime(now).toISOString(),
        payoutTimePassed: now.getTime() >= payoutTimeOfWeek(now).getTime(),
        nextPayoutTotalMicroCcd: sum(rows.filter((row) => row.status === 'due' || row.status === 'paid')).toString(),
        dueNowCount: rows.filter((row) => row.status === 'due').length,
        automatic: schedulerOn,
        history: (entries ?? []).slice(0, 50),
        historyUnavailable: entries === null,
        devSigner: canSign(),
        signing: signing(),
      });
    } catch (err) {
      fail(res, err);
    }
  });

  // One agent's allowance, with no chain call: the agent page reads this next to the agent itself.
  router.get('/agents/:tokenId/allowance', async (req, res) => {
    const tokenId = req.params.tokenId;
    if (!/^\d{1,12}$/.test(tokenId)) return void res.status(400).json({ error: 'invalid_token_id' });
    try {
      // Normally answered from the cache. Another family's agent is not found here.
      const record = await findAgent(tokenId);
      if (!record || record.owner_account !== parent.address) return void res.status(404).json({ error: record ? 'not_your_agent' : 'not_found' });
      const settings = load();
      const entry = allowanceOf(settings, tokenId);
      const now = new Date();
      const gone = settings.revoked[tokenId];
      res.json({
        tokenId,
        weeklyMicroCcd: entry.weeklyMicroCcd,
        lastPaidWeek: entry.lastPaidWeek,
        paidThisWeek: entry.lastPaidWeek === isoWeek(now),
        currentWeek: isoWeek(now),
        nextPayoutAt: nextPayoutTime(now).toISOString(),
        automatic: schedulerOn,
        revoked: gone
          ? {
              at: gone.at,
              wallet: gone.wallet,
              walletUrl: gone.wallet ? explorerAccount(gone.wallet) : null,
              revokeTransaction: gone.revokeTransaction ?? null,
              revokeUrl: gone.revokeTransaction ? explorerTx(gone.revokeTransaction) : null,
              sweepTransaction: gone.sweepTransaction ?? null,
              sweepUrl: gone.sweepTransaction ? explorerTx(gone.sweepTransaction) : null,
              sweptMicroCcd: gone.sweptMicroCcd ?? null,
              // False while money may still sit in the agent's account; POST revoke again to retry the return.
              balanceSettled: Boolean(gone.sweepDone || gone.sweepTransaction),
            }
          : null,
      });
    } catch (err) {
      fail(res, err);
    }
  });

  router.put('/agents/:tokenId/allowance', async (req, res) => {
    const tokenId = req.params.tokenId;
    const body = (req.body ?? {}) as { weeklyMicroCcd?: unknown };
    if (!/^\d{1,12}$/.test(tokenId)) return void res.status(400).json({ error: 'invalid_token_id' });
    if (typeof body.weeklyMicroCcd !== 'string' || !/^\d{1,15}$/.test(body.weeklyMicroCcd) || Object.keys(body).length !== 1) {
      return void res.status(400).json({ error: 'invalid_request' });
    }
    const weekly = BigInt(body.weeklyMicroCcd);
    if (weekly > MAX_WEEKLY) return void res.status(400).json({ error: 'amount_out_of_range' });
    if (!canSign()) return void res.status(403).json({ error: 'sign_in_your_wallet' });
    try {
      const record = await findAgent(tokenId);
      if (!record) return void res.status(404).json({ error: 'not_found' });
      if (record.owner_account !== parent.address) return void res.status(403).json({ error: 'not_your_agent' });
      if (record.status !== 'Active' && weekly > 0n) return void res.status(409).json({ error: 'agent_revoked' });
      const entry = update((settings) => {
        const next = { ...allowanceOf(settings, tokenId), weeklyMicroCcd: weekly.toString() };
        settings.agents[tokenId] = next;
        return next;
      });
      const week = isoWeek(new Date());
      res.json({
        tokenId,
        weeklyMicroCcd: entry.weeklyMicroCcd,
        lastPaidWeek: entry.lastPaidWeek,
        paidThisWeek: entry.lastPaidWeek === week,
        currentWeek: week,
        nextPayoutAt: nextPayoutTime(new Date()).toISOString(),
      });
    } catch (err) {
      fail(res, err);
    }
  });

  /**
   * Pays one agent's allowance for `week`, or says why not. Never throws.
   * It is safe to run twice: the week is written down as paid, and an attempt whose result is not
   * known is looked up on chain before anything is sent again.
   */
  async function payOne(tokenId: string, week: string): Promise<PayoutResult> {
    const entry = allowanceOf(load(), tokenId);
    const base = { tokenId, profile: profileOf(tokenId), amountMicroCcd: entry.weeklyMicroCcd };
    const skip = (reason: string, detail: string): PayoutResult => ({ ...base, outcome: 'skipped', reason, detail });
    try {
      const amount = BigInt(entry.weeklyMicroCcd);
      if (entry.lastPaidWeek === week) {
        return { ...skip('already_paid', `Already paid for ${week}.`), transaction: entry.lastPaidTransaction, explorerUrl: entry.lastPaidTransaction ? explorerTx(entry.lastPaidTransaction) : undefined };
      }
      if (revoking(tokenId)) return skip('revoked', 'This agent is being revoked.');
      // Read fresh, not from the page cache: a pause signed a moment ago must hold the money back.
      const [record, paused] = await Promise.all([
        registry<RegistryRecord | null>('agent_of', { token_id: tokenId }),
        getRule(tokenId, RULE_KEYS.paused),
      ]);
      if (!record || record.owner_account !== parent.address) return skip('not_your_agent', 'This agent is not owned by the parent account.');
      if (record.status !== 'Active') return skip('revoked', 'Revoked agents are never paid.');
      if (paused === '1') return skip('paused', 'Paused, so the allowance is held. It goes out once the agent is resumed.');
      if (!record.agent_wallet) return skip('agent_has_no_wallet', 'The agent has no linked wallet to pay into.');
      const wallet = record.agent_wallet;

      const markPaid = (transaction: string) =>
        update((settings) => {
          settings.agents[tokenId] = { weeklyMicroCcd: allowanceOf(settings, tokenId).weeklyMicroCcd, lastPaidWeek: week, lastPaidTransaction: transaction };
        });

      // An earlier attempt for this week whose result was never written down (a crash, or a lost connection
      // while waiting for the chain). Look for it on chain before sending anything again.
      if (entry.pending?.week === week) {
        const since = Date.parse(entry.pending.at) - 60_000;
        let landed: HistoryEntry | undefined;
        try {
          landed = (await treasuryHistory(treasury.address, 1)).find(
            (h) => h.kind === 'payout' && h.tokenId === tokenId && h.wallet === wallet && h.amountMicroCcd === entry.pending!.amountMicroCcd && Date.parse(h.time) >= since,
          );
        } catch (err) {
          return skip('could_not_confirm_last_attempt', `An earlier attempt may have gone through and the history service could not be read to check (${message(err)}). Try again shortly.`);
        }
        if (landed) {
          markPaid(landed.transaction);
          return { ...base, amountMicroCcd: landed.amountMicroCcd, outcome: 'paid', detail: 'Found on chain from an earlier attempt.', transaction: landed.transaction, explorerUrl: landed.explorerUrl };
        }
        if (Date.now() - Date.parse(entry.pending.at) < ATTEMPT_DEAD_MS) return skip('payment_in_flight', 'An earlier attempt may still be on its way. Try again in a few minutes.');
      }

      const [balance, fee] = await Promise.all([chainBalance(treasury.address), transferFee().catch(() => 0n)]);
      if (balance < amount + fee) return { ...base, outcome: 'failed', reason: 'treasury_too_low', detail: 'The family jar does not hold enough for this allowance and its fee.' };

      // Claim the week before sending. Only one run, in one process, gets past this for an agent and week.
      const claimed = update((settings) => {
        const now = allowanceOf(settings, tokenId);
        if (now.lastPaidWeek === week || now.weeklyMicroCcd !== entry.weeklyMicroCcd) return false;
        if (now.pending?.week === week && now.pending.at !== entry.pending?.at) return false;
        settings.agents[tokenId] = { ...now, pending: { week, at: new Date().toISOString(), amountMicroCcd: amount.toString() } };
        return true;
      });
      if (!claimed) return skip('payment_in_flight', 'Another payout run is handling this agent right now.');
      const memo: JellyMemo = { v: 1, t: 'allowance', a: tokenId };
      const transaction = await asTreasury(() => withNonceRetry(() => transferWithMemo(treasury, wallet, amount, memo)));
      markPaid(transaction);
      return { ...base, outcome: 'paid', transaction, explorerUrl: explorerTx(transaction) };
    } catch (err) {
      console.error(`allowance for agent ${tokenId} failed:`, err);
      // The pending mark stays, so the next run checks the chain before paying again.
      return { ...base, outcome: 'failed', reason: 'error', detail: message(err) };
    }
  }

  let running: PayoutJob | undefined;
  /** Starts a payout run, or returns the one already running: two presses make one run. */
  function startPayout(trigger: PayoutJob['trigger']): PayoutJob {
    if (running) return running;
    sweepJobs();
    const job: PayoutJob = { id: randomBytes(8).toString('hex'), status: 'pending', trigger, week: isoWeek(new Date()), startedAt: new Date().toISOString(), results: [] };
    payouts.set(job.id, job);
    running = job;
    void (async () => {
      try {
        const due = Object.entries(load().agents).filter(([, entry]) => BigInt(entry.weeklyMicroCcd) > 0n);
        for (const [tokenId] of due) job.results.push(await payOne(tokenId, job.week));
        if (job.results.some((r) => r.outcome === 'paid')) clearCache();
      } catch (err) {
        console.error('payout run failed:', err);
      } finally {
        job.status = 'done';
        job.finishedAt = new Date().toISOString();
        running = undefined;
        if (trigger === 'schedule') console.log(`allowance payout ${job.week}:`, job.results.map((r) => `#${r.tokenId} ${r.outcome}${r.reason ? ` (${r.reason})` : ''}`).join(', '));
      }
    })();
    return job;
  }

  const payoutView = (job: PayoutJob) => {
    const paid = job.results.filter((r) => r.outcome === 'paid');
    return {
      id: job.id,
      status: job.status,
      trigger: job.trigger,
      week: job.week,
      startedAt: job.startedAt,
      finishedAt: job.finishedAt ?? null,
      results: job.results,
      paidCount: paid.length,
      totalPaidMicroCcd: paid.reduce((total, r) => total + BigInt(r.amountMicroCcd), 0n).toString(),
    };
  };

  /**
   * Sends money from the family jar to the parent's own wallet. Only for a family that signed in with
   * a wallet: the demo family's "parent" is a server account, and its sandboxes are simulated.
   * Body: `{ all: true }` for everything the jar can send after the network fee, or
   * `{ amountMicroCcd: "<digits>" }`. The jar pays the fee out of what it holds, so the most it can
   * send is its balance less the fee (with a margin).
   */
  let withdrawing = false;
  router.post('/treasury/withdraw', async (req, res) => {
    const body = (req.body ?? {}) as { all?: unknown; amountMicroCcd?: unknown };
    const all = body.all === true;
    if (!all && (typeof body.amountMicroCcd !== 'string' || !/^\d{1,15}$/.test(body.amountMicroCcd))) return void res.status(400).json({ error: 'invalid_request' });
    if (currentFamily().demo) return void res.status(403).json({ error: 'demo_family_cannot_withdraw' });
    if (withdrawing || running) return void res.status(409).json({ error: 'busy', message: 'A payment from the family jar is already on its way. Try again in a minute.' });
    withdrawing = true;
    try {
      const [balance, fee] = await Promise.all([chainBalance(treasury.address), transferFee()]);
      const max = balance - (fee * 11n) / 10n;
      if (max <= 0n) return void res.status(409).json({ error: 'jar_too_low', balanceMicroCcd: balance.toString() });
      const amount = all ? max : BigInt(body.amountMicroCcd as string);
      if (amount <= 0n) return void res.status(400).json({ error: 'invalid_request' });
      if (amount > max) return void res.status(409).json({ error: 'amount_too_high', maxMicroCcd: max.toString() });
      const memo: JellyMemo = { v: 1, t: 'withdraw', a: '0' };
      const transaction = await asTreasury(() => withNonceRetry(() => transferWithMemo(treasury, parent.address, amount, memo)));
      clearCache();
      res.json({ transaction, explorerUrl: explorerTx(transaction), amountMicroCcd: amount.toString(), to: parent.address });
    } catch (err) {
      fail(res, err);
    } finally {
      withdrawing = false;
    }
  });

  router.post('/treasury/payout', (_req, res) => {
    if (!canSign()) return void res.status(403).json({ error: 'sign_in_your_wallet' });
    try {
      const job = startPayout('manual');
      res.status(202).json({ status: 'pending', id: job.id, week: job.week });
    } catch (err) {
      fail(res, err);
    }
  });

  router.get('/treasury/payouts/:id', (req, res) => {
    const job = payouts.get(req.params.id);
    if (!job) return void res.status(404).json({ error: 'unknown_payout' });
    res.json(payoutView(job));
  });

  // The weekly job. It only reads the settings file until something is actually due, then runs the
  // same payout as the button. Paused agents stay "due" and are looked at again on each check.
  // It is started once per family, inside that family's context, and its timers keep that context.
  const schedulerOn = canSign() && !currentFamily().sandbox && process.env.JB_ALLOWANCE_JOB !== '0' && !process.env.VITEST;
  const check = () => {
    try {
      const now = new Date();
      if (now.getTime() < payoutTimeOfWeek(now).getTime()) return;
      const week = isoWeek(now);
      const due = Object.values(load().agents).some((entry) => BigInt(entry.weeklyMicroCcd) > 0n && entry.lastPaidWeek !== week);
      if (due) startPayout('schedule');
    } catch (err) {
      console.error('allowance check failed:', err);
    }
  };
  if (schedulerOn) {
    setTimeout(check, 30_000).unref();
    setInterval(check, CHECK_EVERY_MS).unref();
  }

  /**
   * Sends everything in a revoked agent's account back to the treasury. The fee is paid by the
   * sponsor account, the same way the agent's purchases were, so the whole balance comes back; if
   * that fails the account pays its own fee and keeps just enough for it.
   */
  async function sweep(tokenId: string, wallet: string): Promise<{ status: StepStatus; detail: string; transaction?: string; sweptMicroCcd?: string }> {
    const agent = accountByAddress(wallet);
    if (!agent) return { status: 'skipped', detail: 'This service does not hold the key of the agent’s account, so its balance stays where it is.' };
    const balance = await chainBalance(wallet);
    if (balance === 0n) return { status: 'skipped', detail: 'The agent’s account was already empty.' };
    const memo: JellyMemo = { v: 1, t: 'allowance', a: tokenId, r: 'returned' };
    let sponsoredError: string;
    try {
      const transaction = await inOrder(agent.address, async () => {
        const facilitator = createFacilitator(account('sponsor'));
        const requirements = await buildRequirements(facilitatorExtra(facilitator), { payTo: treasury.address, amountMicroCcd: balance });
        const payment = await createMemoPayment(agent, requirements, memo);
        const verified = await facilitator.verify(payment, requirements);
        if (!verified.isValid) throw new Error(verified.invalidReason ?? 'the sponsored transfer was not valid');
        const settled = await facilitator.settle(payment, requirements);
        if (!settled.success || !settled.transaction) throw new Error(settled.errorReason ?? 'the sponsored transfer did not settle');
        return settled.transaction;
      });
      return { status: 'done', detail: 'The whole balance went back to the treasury. The fee was sponsored.', transaction, sweptMicroCcd: balance.toString() };
    } catch (err) {
      sponsoredError = message(err);
      console.error(`sponsored sweep for agent ${tokenId} failed:`, err);
    }
    // The sponsored attempt may have landed even though it reported an error.
    const left = await chainBalance(wallet);
    if (left === 0n) return { status: 'done', detail: 'The balance went back to the treasury.', sweptMicroCcd: balance.toString() };
    const fee = ((await transferFee()) * 11n) / 10n;
    if (left <= fee) {
      return { status: 'failed', detail: `The balance could not be returned: the sponsored transfer failed (${sponsoredError}) and what is left is less than the network fee.` };
    }
    const amount = left - fee;
    const transaction = await inOrder(agent.address, () => withNonceRetry(() => transferWithMemo(agent, treasury.address, amount, memo)));
    return { status: 'done', detail: 'The balance went back to the family jar, less the network fee.', transaction, sweptMicroCcd: amount.toString() };
  }

  async function runRevoke(job: RevokeJob, record: RegistryRecord) {
    const tokenId = job.tokenId;
    const [revokeStep, sweepStep] = job.steps;
    try {
      if (record.status === 'Active') {
        revokeStep.status = 'running';
        // The registry clears the wallet on revoke, so write it down first.
        update((settings) => {
          settings.revoked[tokenId] = { ...settings.revoked[tokenId], wallet: record.agent_wallet ?? settings.revoked[tokenId]?.wallet ?? null, at: new Date().toISOString() };
        });
        const transaction = await asParent(() =>
          describedAs(`Revoke ${profileOf(tokenId).agent}`, () =>
            withNonceRetry(async () => sendBuilt(await registry<BuiltCall>('build_revoke', { token_id: tokenId, sender: parent.address }), parent)),
          ),
        );
        revokeStep.transaction = transaction;
        revokeStep.explorerUrl = explorerTx(transaction);
        update((settings) => {
          settings.revoked[tokenId] = { ...settings.revoked[tokenId], revokeTransaction: transaction };
          if (settings.agents[tokenId]) settings.agents[tokenId] = { ...settings.agents[tokenId], weeklyMicroCcd: '0', pending: undefined };
        });
        clearCache();
      } else {
        revokeStep.detail = 'Already revoked on chain.';
      }
      revokeStep.status = 'done';

      const wallet = load().revoked[tokenId]?.wallet;
      if (!wallet) {
        sweepStep.status = 'skipped';
        sweepStep.detail = 'The agent had no linked account.';
        update((settings) => {
          settings.revoked[tokenId] = { ...settings.revoked[tokenId], sweepDone: true };
        });
      } else {
        sweepStep.status = 'running';
        const result = await sweep(tokenId, wallet);
        sweepStep.status = result.status;
        sweepStep.detail = result.detail;
        if (result.transaction) {
          sweepStep.transaction = result.transaction;
          sweepStep.explorerUrl = explorerTx(result.transaction);
        }
        if (result.sweptMicroCcd) job.sweptMicroCcd = result.sweptMicroCcd;
        if (result.status !== 'failed') {
          update((settings) => {
            settings.revoked[tokenId] = { ...settings.revoked[tokenId], sweepTransaction: result.transaction, sweptMicroCcd: result.sweptMicroCcd, sweepDone: true };
          });
        }
        clearCache();
      }
      job.status = sweepStep.status === 'failed' ? 'failed' : 'done';
      if (sweepStep.status === 'failed') job.error = sweepStep.detail;
    } catch (err) {
      console.error(`revoking agent ${tokenId} (job ${job.id}) failed:`, err);
      for (const step of job.steps) if (step.status === 'running') step.status = 'failed';
      job.status = 'failed';
      job.error = message(err);
      // The parent said no in their wallet, so nothing was sent: the agent is not on its way out.
      if (walletRefusal(err)) {
        update((settings) => {
          if (!settings.revoked[tokenId]?.revokeTransaction) delete settings.revoked[tokenId];
        });
      }
      clearCache();
    }
  }

  const revokeView = (job: RevokeJob) => ({
    id: job.id,
    tokenId: job.tokenId,
    status: job.status,
    steps: job.steps,
    sweptMicroCcd: job.sweptMicroCcd ?? null,
    error: job.error ?? null,
  });

  // Permanent. Pressing again after a failure carries on from where it stopped: a revoked agent
  // whose balance has not come back yet only gets the sweep.
  router.post('/agents/:tokenId/revoke', async (req, res) => {
    const tokenId = req.params.tokenId;
    if (!/^\d{1,12}$/.test(tokenId)) return void res.status(400).json({ error: 'invalid_token_id' });
    if (!canSign()) return void res.status(403).json({ error: 'sign_in_your_wallet' });
    const busy = [...revokes.values()].find((job) => job.tokenId === tokenId && job.status === 'pending');
    if (busy) return void res.status(202).json({ status: 'pending', id: busy.id });
    try {
      // Fresh from the registry: this must not act on a cached owner or status.
      const record = await registry<RegistryRecord | null>('agent_of', { token_id: tokenId });
      if (!record) return void res.status(404).json({ error: 'not_found' });
      if (record.owner_account !== parent.address) return void res.status(403).json({ error: 'not_your_agent' });
      const kept = load().revoked[tokenId];
      if (record.status !== 'Active' && (!kept?.wallet || kept.sweepDone || kept.sweepTransaction)) return void res.status(409).json({ error: 'already_revoked' });
      const again = [...revokes.values()].find((job) => job.tokenId === tokenId && job.status === 'pending');
      if (again) return void res.status(202).json({ status: 'pending', id: again.id });

      sweepJobs();
      const name = profileOf(tokenId).agent;
      const job: RevokeJob = {
        id: randomBytes(8).toString('hex'),
        tokenId,
        status: 'pending',
        at: Date.now(),
        steps: [
          { key: 'revoke', label: `Revoke ${name} in the registry`, status: 'pending' },
          { key: 'sweep', label: 'Return its balance to the family jar', status: 'pending' },
        ],
      };
      revokes.set(job.id, job);
      void runRevoke(job, record);
      res.status(202).json({ status: 'pending', id: job.id });
    } catch (err) {
      fail(res, err);
    }
  });

  router.get('/agents/:tokenId/revoke/:id', (req, res) => {
    const job = revokes.get(req.params.id);
    if (!job || job.tokenId !== req.params.tokenId) return void res.status(404).json({ error: 'unknown_revoke' });
    res.json(revokeView(job));
  });

  return router;
}
