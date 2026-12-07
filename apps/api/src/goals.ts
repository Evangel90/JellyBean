// Shared family savings goals.
// Each goal has its own Concordium account that holds the savings, so progress is that account's
// balance on chain and who added what is read from the account's history. Only the goal's details
// (name, picture, target, status) live off chain, in .secrets/goals.json.
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Router } from 'express';
import { AccountAddress, CcdAmount, TransactionExpiry, convertEnergyToMicroCcd } from '@concordium/web-sdk';
import { Transaction } from '@concordium/web-sdk/transactions';
import {
  RULE_KEYS,
  WALLET_PROXY,
  account,
  accountByAddress,
  balanceOf,
  client,
  createAgentAccount,
  decodeMemo,
  encodeMemo,
  explorerAccount,
  explorerTx,
  getJson,
  getRule,
  registry,
  transferWithMemo,
  simLedger,
  type Account,
  type JellyMemo,
} from '@jellybean/concordium';
import { cached, clearCache, findAgent, viewOf } from './family.ts';
import { currentFamily, stateFile } from './family-context.ts';
import { canSign, fail, inOrder, signing } from './shared.ts';

/** Icon keys a goal's picture can be. Each one is an icon in apps/web/public/icons. */
export const GOAL_PICTURES = ['target', 'gift', 'home', 'book', 'bag', 'calendar'] as const;
type Picture = (typeof GOAL_PICTURES)[number];
type Status = 'open' | 'reached' | 'paid' | 'cancelled';

interface Goal {
  id: string;
  name: string;
  picture: Picture;
  targetMicroCcd: string;
  /** The goal's own account. Its balance is the savings. */
  address: string;
  /** Name of that account in the dev wallet file. */
  accountName: string;
  /** Which agents may add: every agent in the family, or these token ids. */
  canAdd: 'all' | string[];
  status: Status;
  createdAt: string;
  createTransaction?: string;
  /** Set when the goal is paid out or cancelled. */
  closedAt?: string;
  closeTransaction?: string;
  savedAtCloseMicroCcd?: string;
  returnedMicroCcd?: string;
}

/** Largest target: 100,000 CCD. */
const MAX_TARGET = 100_000_000_000n;
/** The current family's goals. */
const goalsFile = () => stateFile('goals.json');
const TREASURY_MEMBER = '0';

// A transfer costs several CCD in fees on testnet, more than a child usually holds. By default the
// platform's sponsor account pays the fee for money leaving an agent's or a goal's account (a sponsored
// transaction, as for purchases), so a child's whole amount reaches the goal and a payout returns the whole balance.
// Set JB_GOAL_FEES=sender to make each sending account pay its own fee instead.
const SENDER_PAYS_FEE = process.env.JB_GOAL_FEES === 'sender';

function loadGoals(): Goal[] {
  if (!existsSync(goalsFile())) return [];
  return JSON.parse(readFileSync(goalsFile(), 'utf8')) as Goal[];
}

function saveGoals(goals: Goal[]): void {
  const tmp = join(currentFamily().dir, `.goals.${process.pid}.tmp`);
  writeFileSync(tmp, JSON.stringify(goals, null, 2), { mode: 0o600 });
  renameSync(tmp, goalsFile());
}

/** Reads the file again, changes one goal and writes it back, so two writers do not undo each other. */
function patchGoal(id: string, patch: Partial<Goal>): Goal | undefined {
  const goals = loadGoals();
  const goal = goals.find((g) => g.id === id);
  if (!goal) return undefined;
  Object.assign(goal, patch);
  saveGoals(goals);
  return goal;
}

/** Goal id -> name, for showing goal names where only the id is on chain (the timeline). */
export function goalNames(): Record<string, string> {
  try {
    return Object.fromEntries(loadGoals().map((g) => [g.id, g.name]));
  } catch {
    return {};
  }
}

const slug = (name: string) =>
  name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 20).replace(/-+$/, '') || 'goal';

const isAmount = (value: unknown): value is string => typeof value === 'string' && /^\d{1,15}$/.test(value);

/** An answer a route can send as it is. */
interface Answer {
  status: number;
  body: Record<string, unknown>;
}
const refuse = (status: number, error: string, message: string, extra: Record<string, unknown> = {}): Answer => ({ status, body: { error, message, ...extra } });
const ccdText = (micro: bigint) => `${(Number(micro) / 1_000_000).toFixed(2)} CCD`;

interface Deposit {
  /** '0' for the family jar, an agent's token id, or 'other' for money from anywhere else. */
  member: string;
  amountMicroCcd: string;
  time: string;
  transaction: string;
}

interface ProxyTx {
  id: number;
  blockTime: number;
  transactionHash: string;
  details: { type: string; outcome: string; memo?: string; transferAmount?: string; transferSource?: string; transferDestination?: string };
}

interface Member {
  tokenId: string;
  wallet: string | null;
  name: string;
  avatar: string;
}

export function goalRoutes() {
  const router = Router();
  const parent = currentFamily().owner;
  const treasury = currentFamily().jar;
  /** Pays the fee for transfers out of agent and goal accounts, as it does for purchases. */
  const sponsor = account('sponsor');

  // ---- who is in the family -------------------------------------------------------------------

  async function familyMembers(): Promise<Member[]> {
    const { agents } = await cached('owned', () =>
      registry<{ agents: Parameters<typeof viewOf>[0][] }>('agents_by_owner', { owner_account: parent.address }),
    );
    const views = await Promise.all(agents.map(viewOf));
    return views.map((v) => ({ tokenId: v.tokenId, wallet: v.wallet, name: v.profile.child, avatar: v.profile.avatar }));
  }

  // ---- reading a goal from chain --------------------------------------------------------------

  /** Money that arrived in the goal's account, newest first, read from the public history service. */
  async function deposits(goal: Goal): Promise<Deposit[]> {
    const txs: ProxyTx[] = [];
    let from: number | undefined;
    for (let page = 0; page < 5; page++) {
      const res = await getJson<{ transactions: ProxyTx[] }>(
        `${WALLET_PROXY}/v1/accTransactions/${goal.address}?limit=100&order=descending${from ? `&from=${from}` : ''}`,
      );
      txs.push(...res.transactions);
      if (res.transactions.length < 100) break;
      from = res.transactions[res.transactions.length - 1].id;
    }
    // Who sent it is decided by the sending account, which cannot be faked. The memo is only used
    // when the family's accounts cannot be looked up just now.
    const members = await familyMembers().catch(() => null);
    const out: Deposit[] = [];
    for (const tx of txs) {
      const d = tx.details;
      if (d.outcome !== 'success' || d.transferDestination !== goal.address || !d.transferAmount || d.transferAmount === '0') continue;
      let member = 'other';
      if (d.transferSource === treasury.address) member = TREASURY_MEMBER;
      else if (members) member = members.find((m) => m.wallet && m.wallet === d.transferSource)?.tokenId ?? 'other';
      else {
        const memo = d.memo ? decodeMemo(d.memo) : undefined;
        if (memo?.t === 'goal' && memo.i === goal.id && /^\d+$/.test(memo.a) && memo.a !== TREASURY_MEMBER) member = memo.a;
      }
      out.push({ member, amountMicroCcd: d.transferAmount, time: new Date(tx.blockTime * 1000).toISOString(), transaction: tx.transactionHash });
    }
    return out;
  }

  // What this service sent in the last minutes. The history service lags the chain by a few seconds,
  // so these fill the gap until it shows them.
  const justSent = new Map<string, Deposit[]>();
  const remember = (goalId: string, deposit: Deposit) => justSent.set(goalId, [deposit, ...(justSent.get(goalId) ?? [])]);

  async function goalView(goal: Goal, agent: string | undefined, members: Member[] | null) {
    const closed = goal.status === 'paid' || goal.status === 'cancelled';
    const [balance, history] = await Promise.all([
      closed ? null : cached(`goal:balance:${goal.id}`, () => balanceOf(goal.address)),
      cached(`goal:history:${goal.id}`, () => deposits(goal)).catch((err) => {
        console.error('goal history unavailable:', (err as Error).message);
        return null;
      }),
    ]);

    let status = goal.status;
    if (status === 'open' && balance != null && balance >= BigInt(goal.targetMicroCcd)) {
      status = 'reached';
      patchGoal(goal.id, { status });
    }

    const seen = new Set((history ?? []).map((d) => d.transaction));
    const pending = (justSent.get(goal.id) ?? []).filter((d) => !seen.has(d.transaction) && Date.now() - Date.parse(d.time) < 10 * 60_000);
    if (history) justSent.set(goal.id, pending);
    const all = [...pending, ...(history ?? [])];

    const totals = new Map<string, bigint>();
    for (const d of all) totals.set(d.member, (totals.get(d.member) ?? 0n) + BigInt(d.amountMicroCcd));
    const contributions = [...totals.entries()]
      .filter(([member]) => member !== 'other')
      .map(([member, amount]) => {
        const who = members?.find((m) => m.tokenId === member);
        return {
          member,
          name: member === TREASURY_MEMBER ? 'Family jar' : (who?.name ?? `Agent #${member}`),
          avatar: member === TREASURY_MEMBER ? null : (who?.avatar ?? null),
          amountMicroCcd: amount.toString(),
        };
      })
      .sort((a, b) => (BigInt(b.amountMicroCcd) > BigInt(a.amountMicroCcd) ? 1 : -1));

    return {
      id: goal.id,
      name: goal.name,
      picture: goal.picture,
      targetMicroCcd: goal.targetMicroCcd,
      // A finished goal's account is empty; what it held when it closed is kept with the goal.
      savedMicroCcd: closed ? (goal.savedAtCloseMicroCcd ?? '0') : balance!.toString(),
      status,
      mineMicroCcd: (agent ? (totals.get(agent) ?? 0n) : 0n).toString(),
      address: goal.address,
      explorerUrl: explorerAccount(goal.address),
      canAdd: goal.canAdd,
      createdAt: goal.createdAt,
      contributions,
      otherMicroCcd: (totals.get('other') ?? 0n).toString(),
      recent: all.slice(0, 10).map((d) => ({ ...d, explorerUrl: explorerTx(d.transaction) })),
      historyUnavailable: history === null,
      closed: closed
        ? {
            at: goal.closedAt ?? null,
            returnedMicroCcd: goal.returnedMicroCcd ?? '0',
            transaction: goal.closeTransaction ?? null,
            explorerUrl: goal.closeTransaction ? explorerTx(goal.closeTransaction) : null,
          }
        : null,
    };
  }

  /** One goal read fresh, for the answer to something this service just did. */
  async function freshView(goalId: string, agent?: string) {
    const goal = loadGoals().find((g) => g.id === goalId);
    if (!goal) return null;
    return goalView(goal, agent, await familyMembers().catch(() => null));
  }

  // ---- sending money --------------------------------------------------------------------------

  let rate: { at: number; params: Awaited<ReturnType<typeof client.getBlockChainParameters>> } | undefined;
  async function chainParams() {
    if (!rate || Date.now() - rate.at > 60_000) rate = { at: Date.now(), params: await client.getBlockChainParameters() };
    return rate.params;
  }

  // The builder's staged types do not expose `build` after `addMetadata`, so it is typed loosely (as in packages/concordium/src/tx.ts).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function build(sender: Account, to: string, amount: bigint, memo: JellyMemo, nonce: unknown, sponsored: boolean): any {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let tx: any = Transaction.transfer({ toAddress: AccountAddress.fromBase58(to), amount: CcdAmount.fromMicroCcd(amount) }, encodeMemo(memo));
    tx = tx.addMetadata({ sender: sender.accountAddress, nonce, expiry: TransactionExpiry.futureMinutes(5) });
    if (sponsored) tx = tx.addSponsor(sponsor.accountAddress);
    return tx.build();
  }

  /** What a memo transfer costs in microCCD at the chain's current rate. The amount sent does not change it. */
  async function feeFor(sender: Account, to: string, memo: JellyMemo, sponsored: boolean): Promise<bigint> {
    // A demo sandbox charges no fees.
    if (simLedger()) return 0n;
    const { nonce } = await client.getNextAccountNonce(sender.accountAddress);
    const energy = Transaction.getEnergyCost(build(sender, to, 1n, memo, nonce, sponsored));
    return convertEnergyToMicroCcd(energy, await chainParams()).microCcdAmount;
  }

  /** A memo transfer whose fee the sponsor account pays: the sender signs the transfer, the sponsor signs for the fee. */
  async function sendSponsored(sender: Account, to: string, amount: bigint, memo: JellyMemo): Promise<string> {
    // In a demo sandbox this is a simulated transfer (transferWithMemo sends nothing there).
    if (simLedger()) return transferWithMemo(sender, to, amount, memo);
    const attempt = async () => {
      const { nonce } = await client.getNextAccountNonce(sender.accountAddress);
      const signed = await Transaction.sign(build(sender, to, amount, memo, nonce, true), sender.signer);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const sponsored = await Transaction.sponsor(signed as any, sponsor.signer);
      const hash = await client.sendTransaction(Transaction.finalize(sponsored));
      const outcome = await client.waitForTransactionFinalization(hash);
      const summary = outcome.summary as { type: string; transactionType?: string; rejectReason?: unknown };
      if (summary.type === 'accountTransaction' && summary.transactionType === 'failed') {
        throw new Error(`Transaction rejected: ${JSON.stringify(summary.rejectReason)}`);
      }
      return hash.toString();
    };
    return retryOnce(attempt);
  }

  /** Another sender may have used the same nonce a moment ago; that is worth one more try. */
  async function retryOnce<T>(attempt: () => Promise<T>): Promise<T> {
    try {
      return await attempt();
    } catch (err) {
      if (!/nonce|duplicate/i.test(String((err as Error).message ?? err))) throw err;
      await new Promise((resolve) => setTimeout(resolve, 4000));
      return attempt();
    }
  }

  /** Sends from an account this service holds (an agent or a goal), with the fee paid as configured. */
  const sendHeld = (sender: Account, to: string, amount: bigint, memo: JellyMemo) =>
    SENDER_PAYS_FEE ? retryOnce(() => transferWithMemo(sender, to, amount, memo)) : sendSponsored(sender, to, amount, memo);

  // ---- slow actions: answer 202 at once, the page asks for the result -------------------------

  const KEEP_MS = 15 * 60_000;
  const jobs = new Map<string, { at: number; answer?: Answer }>();
  function start(work: () => Promise<Answer>): Answer {
    for (const [id, job] of jobs) if (Date.now() - job.at > KEEP_MS) jobs.delete(id);
    const id = randomUUID();
    const job: { at: number; answer?: Answer } = { at: Date.now() };
    jobs.set(id, job);
    void work()
      .catch((err): Answer => {
        console.error('goal action failed:', err);
        return { status: 502, body: { error: 'upstream_failure', message: String((err as Error).message ?? err) } };
      })
      .then((answer) => {
        job.answer = answer;
      });
    return { status: 202, body: { status: 'pending', id } };
  }

  router.get('/goals/jobs/:jobId', (req, res) => {
    const job = jobs.get(req.params.jobId);
    if (!job) return void res.status(404).json({ error: 'unknown_job' });
    if (!job.answer) return void res.json({ status: 'pending' });
    res.json({ status: 'done', httpStatus: job.answer.status, result: job.answer.body });
  });

  // ---- reading --------------------------------------------------------------------------------

  router.get('/goals', async (req, res) => {
    const agent = typeof req.query.agent === 'string' && /^\d{1,12}$/.test(req.query.agent) ? req.query.agent : undefined;
    try {
      const goals = loadGoals();
      const members = goals.length ? await familyMembers().catch(() => null) : null;
      const views = await Promise.all(goals.map((goal) => goalView(goal, agent, members)));
      res.json({
        goals: views.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        pictures: GOAL_PICTURES,
        // Who pays the network fee when a child adds to a goal or a goal is paid out.
        feePaidBy: SENDER_PAYS_FEE ? 'sender' : 'sponsor',
        devSigner: canSign(),
        signing: signing(),
      });
    } catch (err) {
      fail(res, err);
    }
  });

  // ---- creating -------------------------------------------------------------------------------

  router.post('/goals', (req, res) => {
    const body = (req.body ?? {}) as { name?: unknown; picture?: unknown; targetMicroCcd?: unknown; canAdd?: unknown };
    const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
    if (name.length < 1 || name.length > 40) return void res.status(400).json({ error: 'invalid_name', message: 'A goal needs a name of 1 to 40 characters.' });
    if (!GOAL_PICTURES.includes(body.picture as Picture)) return void res.status(400).json({ error: 'invalid_picture', message: `The picture must be one of: ${GOAL_PICTURES.join(', ')}.` });
    if (!isAmount(body.targetMicroCcd) || BigInt(body.targetMicroCcd) <= 0n || BigInt(body.targetMicroCcd) > MAX_TARGET) {
      return void res.status(400).json({ error: 'invalid_target', message: 'The target must be more than 0 and at most 100,000 CCD.' });
    }
    let canAdd: Goal['canAdd'] = 'all';
    if (body.canAdd !== undefined && body.canAdd !== 'all') {
      if (!Array.isArray(body.canAdd) || !body.canAdd.every((id) => typeof id === 'string' && /^\d{1,12}$/.test(id))) {
        return void res.status(400).json({ error: 'invalid_can_add', message: 'canAdd must be "all" or a list of agent numbers.' });
      }
      canAdd = body.canAdd as string[];
    }
    if (!canSign()) return void res.status(403).json({ error: 'sign_in_your_wallet', message: 'Creating a goal needs your wallet.' });

    const id = `${slug(name)}-${randomBytes(3).toString('hex').slice(0, 4)}`;
    const picture = body.picture as Picture;
    const targetMicroCcd = BigInt(body.targetMicroCcd).toString();
    const answer = start(async () => {
      // The account comes first: a goal is only saved once it has somewhere to hold money.
      // Account names are shared by every family on this server, so a real family's goal carries part of its id.
      const created = await createAgentAccount(currentFamily().demo ? `goal-${id}` : `goal-${id}-${currentFamily().id.slice(0, 8)}`);
      const goal: Goal = {
        id,
        name,
        picture,
        targetMicroCcd,
        address: created.address,
        accountName: created.name,
        canAdd,
        status: 'open',
        createdAt: new Date().toISOString(),
        createTransaction: created.transaction,
      };
      saveGoals([...loadGoals(), goal]);
      return {
        status: 201,
        body: {
          goal: await freshView(id),
          accountTransaction: created.transaction ?? null,
          accountTransactionUrl: created.transaction ? explorerTx(created.transaction) : null,
        },
      };
    });
    res.status(answer.status).json({ ...answer.body, goalId: id });
  });

  // ---- adding money ---------------------------------------------------------------------------

  /** The goal if money can be added now, with how much is still needed; otherwise the refusal. */
  async function openGoal(goalId: string, amount: bigint): Promise<{ goal: Goal; remaining: bigint } | Answer> {
    const goal = loadGoals().find((g) => g.id === goalId);
    if (!goal) return refuse(404, 'unknown_goal', 'There is no goal with that id.');
    if (goal.status !== 'open') {
      const why = goal.status === 'reached' ? 'This goal has reached its target.' : goal.status === 'paid' ? 'This goal has been paid out.' : 'This goal was cancelled.';
      return refuse(409, 'goal_not_open', `${why} No more money can be added.`, { goalStatus: goal.status });
    }
    const saved = await balanceOf(goal.address);
    const remaining = BigInt(goal.targetMicroCcd) - saved;
    if (remaining <= 0n) {
      patchGoal(goal.id, { status: 'reached' });
      return refuse(409, 'goal_not_open', 'This goal has reached its target. No more money can be added.', { goalStatus: 'reached' });
    }
    if (amount > remaining) {
      return refuse(409, 'above_amount_needed', `Only ${ccdText(remaining)} is still needed for this goal.`, { remainingMicroCcd: remaining.toString() });
    }
    return { goal, remaining };
  }

  /** After money arrived: note it, drop cached reads and mark the goal reached if it is. */
  async function settle(goal: Goal, member: string, amount: bigint, transaction: string, feeMicroCcd: bigint | null, feePaidBy: string): Promise<Answer> {
    remember(goal.id, { member, amountMicroCcd: amount.toString(), time: new Date().toISOString(), transaction });
    clearCache();
    const saved = await balanceOf(goal.address).catch(() => null);
    if (saved != null && saved >= BigInt(goal.targetMicroCcd)) patchGoal(goal.id, { status: 'reached' });
    return {
      status: 200,
      body: {
        transaction,
        explorerUrl: explorerTx(transaction),
        amountMicroCcd: amount.toString(),
        feeMicroCcd: feeMicroCcd?.toString() ?? null,
        feePaidBy,
        goal: await freshView(goal.id, member === TREASURY_MEMBER ? undefined : member).catch(() => null),
      },
    };
  }

  // A child's agent adds from its own account.
  router.post('/agents/:tokenId/goals/:goalId/contribute', async (req, res) => {
    const { tokenId, goalId } = req.params;
    const body = (req.body ?? {}) as { amountMicroCcd?: unknown };
    if (!/^\d{1,12}$/.test(tokenId)) return void res.status(400).json({ error: 'invalid_token_id', message: 'That is not an agent number.' });
    if (!isAmount(body.amountMicroCcd) || BigInt(body.amountMicroCcd) <= 0n || Object.keys(body).length !== 1) {
      return void res.status(400).json({ error: 'invalid_request', message: 'Send { amountMicroCcd } as a whole number of microCCD above 0.' });
    }
    if (!canSign()) return void res.status(403).json({ error: 'agent_keys_not_held_here', message: 'This service does not hold the agent’s key.' });
    const amount = BigInt(body.amountMicroCcd);
    const memo: JellyMemo = { v: 1, t: 'goal', a: tokenId, i: goalId };

    // Everything that can refuse is checked now, so the caller hears the reason at once.
    const check = async (): Promise<{ goal: Goal; agent: Account; fee: bigint | null } | Answer> => {
      const open = await openGoal(goalId, amount);
      if ('status' in open) return open;
      const record = await findAgent(tokenId);
      if (!record) return refuse(404, 'not_found', 'There is no agent with that number.');
      if (record.owner_account !== parent.address) return refuse(403, 'not_your_agent', 'That agent belongs to another family.');
      if (open.goal.canAdd !== 'all' && !open.goal.canAdd.includes(tokenId)) return refuse(403, 'agent_cannot_add', 'This agent is not allowed to add to this goal.');
      if (!record.agent_wallet) return refuse(409, 'agent_has_no_wallet', 'This agent has no account to pay from.');
      // Status is read fresh, not from the cached view: a pause must stop the very next transfer.
      const [active, paused] = await Promise.all([
        registry<{ exists?: boolean; active?: boolean; status?: string }>('is_active', { token_id: tokenId }),
        getRule(tokenId, RULE_KEYS.paused),
      ]);
      if (!active.exists || active.active !== true || active.status !== 'Active') return refuse(409, 'agent_revoked', 'This agent has been revoked and cannot move money.');
      if (paused === '1') return refuse(409, 'agent_paused', 'This agent is paused. Resume it to add to a goal.');
      const agent = accountByAddress(record.agent_wallet);
      if (!agent) return refuse(409, 'agent_key_not_held', 'This service does not hold the key for the agent’s account.');
      const [balance, fee] = await Promise.all([
        balanceOf(agent.address),
        SENDER_PAYS_FEE ? feeFor(agent, open.goal.address, memo, false) : null,
      ]);
      if (balance < amount + (fee ?? 0n)) {
        const message = fee
          ? `The agent has ${ccdText(balance)}. Adding ${ccdText(amount)} also costs a network fee of about ${ccdText(fee)}, so it needs ${ccdText(amount + fee)}.`
          : `The agent has ${ccdText(balance)}, which is less than ${ccdText(amount)}.`;
        return refuse(409, 'not_enough_balance', message, { balanceMicroCcd: balance.toString(), feeMicroCcd: fee?.toString() ?? null });
      }
      return { goal: open.goal, agent, fee };
    };

    try {
      const first = await check();
      if ('status' in first) return void res.status(first.status).json(first.body);
      const answer = start(() =>
        inOrder(first.agent.address, async () => {
          // Checked again in the queue: something may have been added while this waited.
          const again = await check();
          if ('status' in again) return again;
          const fee = again.fee ?? (await feeFor(again.agent, again.goal.address, memo, true).catch(() => null));
          const transaction = await sendHeld(again.agent, again.goal.address, amount, memo);
          return settle(again.goal, tokenId, amount, transaction, fee, SENDER_PAYS_FEE ? 'sender' : 'sponsor');
        }),
      );
      res.status(answer.status).json(answer.body);
    } catch (err) {
      fail(res, err);
    }
  });

  // The parent adds from the family jar.
  router.post('/goals/:goalId/contribute', async (req, res) => {
    const { goalId } = req.params;
    const body = (req.body ?? {}) as { amountMicroCcd?: unknown };
    if (!isAmount(body.amountMicroCcd) || BigInt(body.amountMicroCcd) <= 0n || Object.keys(body).length !== 1) {
      return void res.status(400).json({ error: 'invalid_request', message: 'Send { amountMicroCcd } as a whole number of microCCD above 0.' });
    }
    if (!canSign()) return void res.status(403).json({ error: 'sign_in_your_wallet', message: 'Adding from the family jar needs your wallet.' });
    const amount = BigInt(body.amountMicroCcd);
    const memo: JellyMemo = { v: 1, t: 'goal', a: TREASURY_MEMBER, i: goalId };

    const check = async (): Promise<{ goal: Goal; fee: bigint } | Answer> => {
      const open = await openGoal(goalId, amount);
      if ('status' in open) return open;
      const [balance, fee] = await Promise.all([balanceOf(treasury.address), feeFor(treasury, open.goal.address, memo, false)]);
      if (balance < amount + fee) {
        return refuse(409, 'not_enough_balance', `The family jar has ${ccdText(balance)}. This needs ${ccdText(amount)} plus a network fee of about ${ccdText(fee)}.`, {
          balanceMicroCcd: balance.toString(),
          feeMicroCcd: fee.toString(),
        });
      }
      return { goal: open.goal, fee };
    };

    try {
      const first = await check();
      if ('status' in first) return void res.status(first.status).json(first.body);
      const answer = start(() =>
        inOrder(treasury.address, async () => {
          const again = await check();
          if ('status' in again) return again;
          const transaction = await retryOnce(() => transferWithMemo(treasury, again.goal.address, amount, memo));
          return settle(again.goal, TREASURY_MEMBER, amount, transaction, again.fee, 'treasury');
        }),
      );
      res.status(answer.status).json(answer.body);
    } catch (err) {
      fail(res, err);
    }
  });

  // ---- finishing ------------------------------------------------------------------------------

  /**
   * Sends everything in the goal's account to the family jar and closes the goal.
   * Used for both a payout (target reached) and a cancellation: either way the money goes back to
   * the family jar, not to each person who added.
   */
  function close(kind: 'payout' | 'cancel') {
    const closedAs: Status = kind === 'payout' ? 'paid' : 'cancelled';
    return async (req: import('express').Request, res: import('express').Response) => {
      const goalId = String(req.params.goalId);
      if (!canSign()) return void res.status(403).json({ error: 'sign_in_your_wallet', message: 'This needs your wallet.' });

      const check = (): { goal: Goal; holder: Account } | Answer => {
        const goal = loadGoals().find((g) => g.id === goalId);
        if (!goal) return refuse(404, 'unknown_goal', 'There is no goal with that id.');
        if (goal.status === 'paid' || goal.status === 'cancelled') {
          return refuse(409, 'goal_already_closed', goal.status === 'paid' ? 'This goal has already been paid out.' : 'This goal was already cancelled.', { goalStatus: goal.status });
        }
        if (kind === 'payout' && goal.status !== 'reached') {
          return refuse(409, 'goal_not_reached', 'A goal can be paid out once it reaches its target. To stop early, cancel it.', { goalStatus: goal.status });
        }
        const holder = accountByAddress(goal.address);
        if (!holder) return refuse(409, 'goal_key_not_held', 'This service does not hold the key for the goal’s account.');
        return { goal, holder };
      };

      const first = check();
      if ('status' in first) return void res.status(first.status).json(first.body);
      const answer = start(() =>
        inOrder(first.holder.address, async () => {
          const again = check();
          if ('status' in again) return again;
          const { goal, holder } = again;
          const memo: JellyMemo = { v: 1, t: 'goal', a: TREASURY_MEMBER, i: goal.id, r: kind };
          const balance = await balanceOf(goal.address);
          const fee = balance > 0n ? await feeFor(holder, treasury.address, memo, !SENDER_PAYS_FEE) : 0n;
          let returned = 0n;
          let transaction: string | undefined;
          if (balance > 0n) {
            if (SENDER_PAYS_FEE && balance <= fee) {
              return refuse(409, 'balance_below_fee', `The goal holds ${ccdText(balance)}, less than the network fee of about ${ccdText(fee)}, so it cannot be moved.`, {
                balanceMicroCcd: balance.toString(),
                feeMicroCcd: fee.toString(),
              });
            }
            returned = SENDER_PAYS_FEE ? balance - fee : balance;
            transaction = await sendHeld(holder, treasury.address, returned, memo);
          }
          patchGoal(goal.id, {
            status: closedAs,
            closedAt: new Date().toISOString(),
            closeTransaction: transaction,
            savedAtCloseMicroCcd: balance.toString(),
            returnedMicroCcd: returned.toString(),
          });
          clearCache();
          return {
            status: 200,
            body: {
              status: closedAs,
              transaction: transaction ?? null,
              explorerUrl: transaction ? explorerTx(transaction) : null,
              returnedMicroCcd: returned.toString(),
              returnedTo: treasury.address,
              feeMicroCcd: fee.toString(),
              feePaidBy: SENDER_PAYS_FEE ? 'sender' : 'sponsor',
              goal: await freshView(goal.id).catch(() => null),
            },
          };
        }),
      );
      res.status(answer.status).json(answer.body);
    };
  }

  router.post('/goals/:goalId/payout', close('payout'));
  router.post('/goals/:goalId/cancel', close('cancel'));

  return router;
}
