// Money lessons and their rewards.
// The child reads a lesson and answers its questions; this service marks them. A full score pays a small
// reward from the family jar, once per agent per lesson, with a memo that says what it was for.
// The parent sets each lesson's reward and can switch a topic off. Progress and settings live in
// .secrets/lessons.json; the payments themselves are on chain.
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { Router } from 'express';
import { account, agentTimeline, balanceOf as chainBalance, explorerTx, registry, transferWithMemo } from '@jellybean/concordium';
import { cached, clearCache, viewOf } from './family.ts';
import { LESSONS, lessonById, markAnswers, publicLesson, type Lesson } from './lessons-content.ts';
import { currentFamily, stateFile } from './family-context.ts';
import { canSign, fail, inOrder } from './shared.ts';

/** Reward for a lesson the parent has not priced: 0.5 CCD. */
export const DEFAULT_REWARD = 500_000n;
/** The most a parent can set for one lesson: 2 CCD. */
export const MAX_REWARD = 2_000_000n;
/** The most one agent can earn from lessons in a day (UTC): 2 CCD. */
export const DAILY_CAP = 2_000_000n;
/** A payment that has not finished after this long is taken as lost, so the child is not locked out. */
export const PENDING_MS = 10 * 60_000;

export interface Completion {
  /** When the reward was claimed (ISO time). The day it counts towards is the UTC day of this time. */
  at: string;
  rewardMicroCcd: string;
  /** The payment, once it is on chain. Null for a reward of zero, or while the payment is being sent. */
  transaction: string | null;
  /** True while the payment is being sent. */
  pending?: boolean;
}

export interface LessonState {
  /** What the parent has set, by lesson id. A lesson with no entry is on, at the default reward. */
  lessons: Record<string, { rewardMicroCcd?: string; enabled?: boolean }>;
  /** Finished lessons by agent token id, then lesson id. */
  agents: Record<string, { done: Record<string, Completion> }>;
}

export const emptyState = (): LessonState => ({ lessons: {}, agents: {} });

// --- Rules. Pure functions of the state, so they can be tested without a chain. ---

export function rewardOf(state: LessonState, lessonId: string): bigint {
  const set = state.lessons[lessonId]?.rewardMicroCcd;
  return set !== undefined && /^\d+$/.test(set) ? BigInt(set) : DEFAULT_REWARD;
}

export const enabledOf = (state: LessonState, lessonId: string): boolean => state.lessons[lessonId]?.enabled !== false;

/** The agent's record for a lesson, ignoring a payment that started long ago and never finished. */
export function completionOf(state: LessonState, tokenId: string, lessonId: string, now: Date): Completion | undefined {
  const entry = state.agents[tokenId]?.done[lessonId];
  if (!entry) return undefined;
  if (entry.pending && now.getTime() - new Date(entry.at).getTime() > PENDING_MS) return undefined;
  return entry;
}

const dayOf = (time: Date | string) => (typeof time === 'string' ? time : time.toISOString()).slice(0, 10);

/** Lesson rewards claimed by the agent on the UTC day of `now`, paid or on their way. */
export function earnedToday(state: LessonState, tokenId: string, now: Date): bigint {
  let total = 0n;
  for (const lessonId of Object.keys(state.agents[tokenId]?.done ?? {})) {
    const entry = completionOf(state, tokenId, lessonId, now);
    if (entry && dayOf(entry.at) === dayOf(now)) total += BigInt(entry.rewardMicroCcd);
  }
  return total;
}

export type Decision = 'pay' | 'already_done' | 'in_progress' | 'daily_cap';

/** Whether a full score on this lesson may be paid now. */
export function decide(state: LessonState, tokenId: string, lessonId: string, reward: bigint, now: Date): Decision {
  const entry = completionOf(state, tokenId, lessonId, now);
  if (entry) return entry.pending ? 'in_progress' : 'already_done';
  if (earnedToday(state, tokenId, now) + reward > DAILY_CAP) return 'daily_cap';
  return 'pay';
}

/** Records the claim before any money moves, so a second request finds it. A zero reward is finished at once. */
export function claim(state: LessonState, tokenId: string, lessonId: string, reward: bigint, now: Date): Completion {
  const entry: Completion = { at: now.toISOString(), rewardMicroCcd: reward.toString(), transaction: null };
  if (reward > 0n) entry.pending = true;
  (state.agents[tokenId] ??= { done: {} }).done[lessonId] = entry;
  return entry;
}

/** Marks a claim as paid. */
export function settle(state: LessonState, tokenId: string, lessonId: string, transaction: string): void {
  const entry = state.agents[tokenId]?.done[lessonId];
  if (!entry) return;
  entry.transaction = transaction;
  delete entry.pending;
}

/** Drops a claim whose payment failed, so the child can try again. A paid claim is never dropped. */
export function release(state: LessonState, tokenId: string, lessonId: string): void {
  const done = state.agents[tokenId]?.done;
  if (done?.[lessonId]?.pending) delete done[lessonId];
}

// --- Storage ---

/** The current family's progress and settings. */
const stateFileNow = () => stateFile('lessons.json');

function load(): LessonState {
  if (!existsSync(stateFileNow())) return emptyState();
  const raw = JSON.parse(readFileSync(stateFileNow(), 'utf8')) as Partial<LessonState>;
  return { lessons: raw.lessons ?? {}, agents: raw.agents ?? {} };
}

function save(state: LessonState): void {
  const tmp = `${stateFileNow()}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(state, null, 2), { mode: 0o600 });
  renameSync(tmp, stateFileNow());
}

/** Read, change and write in one synchronous step, so two requests cannot interleave. */
function change<T>(edit: (state: LessonState) => T): T {
  const state = load();
  const result = edit(state);
  save(state);
  return result;
}

/** Lesson id -> title, for showing rewards by name in the timeline. */
export function lessonNames(): Record<string, string> {
  return Object.fromEntries(LESSONS.map((lesson) => [lesson.id, lesson.title]));
}

// --- Routes ---

interface RegistryRecord {
  token_id: string | number;
  token_address?: string;
  owner_account: string;
  agent_wallet: string | null;
  status: string;
}

type Answer = { status: number; body: Record<string, unknown> };

const TOKEN_ID = /^\d{1,12}$/;

/** What the screens need to know about one lesson for one agent (or for no agent). */
function row(state: LessonState, lesson: Lesson, tokenId: string | undefined, now: Date) {
  const entry = tokenId ? completionOf(state, tokenId, lesson.id, now) : undefined;
  const done = Boolean(entry && !entry.pending);
  return {
    id: lesson.id,
    title: lesson.title,
    summary: lesson.summary,
    icon: lesson.icon,
    tone: lesson.tone,
    steps: lesson.steps.length,
    questions: lesson.questions.length,
    rewardMicroCcd: rewardOf(state, lesson.id).toString(),
    status: done ? ('done' as const) : ('todo' as const),
    enabled: enabledOf(state, lesson.id),
    // For a finished lesson: what was paid and where to see it.
    paidMicroCcd: done ? entry!.rewardMicroCcd : null,
    finishedAt: done ? entry!.at : null,
    transaction: done ? entry!.transaction : null,
    explorerUrl: done && entry!.transaction ? explorerTx(entry!.transaction) : null,
  };
}

export function lessonRoutes() {
  const router = Router();
  const parent = currentFamily().owner;
  const treasury = currentFamily().jar;

  // The child's list. Without `agent` every lesson is "todo".
  router.get('/lessons', (req, res) => {
    const agent = typeof req.query.agent === 'string' && req.query.agent !== '' ? req.query.agent : undefined;
    if (agent !== undefined && !TOKEN_ID.test(agent)) return void res.status(400).json({ error: 'invalid_token_id' });
    const state = load();
    const now = new Date();
    res.json({
      lessons: LESSONS.map((lesson) => row(state, lesson, agent, now)),
      dailyCapMicroCcd: DAILY_CAP.toString(),
      earnedTodayMicroCcd: agent ? earnedToday(state, agent, now).toString() : '0',
    });
  });

  // The parent's page: every child's progress and what has been paid, plus each lesson's settings.
  router.get('/lessons/overview', async (_req, res) => {
    try {
      const { agents } = await cached('owned', () => registry<{ agents: RegistryRecord[] }>('agents_by_owner', { owner_account: parent.address }));
      const views = await Promise.all(agents.map(viewOf));
      const state = load();
      const now = new Date();
      const lessons = LESSONS.map((lesson) => {
        const { id, title, summary, icon, tone, steps, questions, rewardMicroCcd, enabled } = row(state, lesson, undefined, now);
        return { id, title, summary, icon, tone, steps, questions, rewardMicroCcd, enabled };
      });
      const children = views.map((view) => {
        const done = LESSONS.map((lesson) => row(state, lesson, view.tokenId, now))
          .filter((r) => r.status === 'done')
          .map((r) => ({ lessonId: r.id, title: r.title, at: r.finishedAt, rewardMicroCcd: r.paidMicroCcd, transaction: r.transaction, explorerUrl: r.explorerUrl }))
          .sort((a, b) => String(b.at).localeCompare(String(a.at)));
        return {
          tokenId: view.tokenId,
          profile: view.profile,
          status: view.status,
          ageBand: view.ageBand,
          finished: done.length,
          total: LESSONS.length,
          paidMicroCcd: done.reduce((sum, d) => sum + BigInt(d.rewardMicroCcd ?? '0'), 0n).toString(),
          earnedTodayMicroCcd: earnedToday(state, view.tokenId, now).toString(),
          done,
        };
      });
      res.json({
        lessons,
        children,
        totalPaidMicroCcd: children.reduce((sum, c) => sum + BigInt(c.paidMicroCcd), 0n).toString(),
        defaultRewardMicroCcd: DEFAULT_REWARD.toString(),
        maxRewardMicroCcd: MAX_REWARD.toString(),
        dailyCapMicroCcd: DAILY_CAP.toString(),
      });
    } catch (err) {
      fail(res, err);
    }
  });

  // One lesson to read and answer. The right answers stay here.
  router.get('/lessons/:id', (req, res) => {
    const lesson = lessonById(req.params.id);
    if (!lesson) return void res.status(404).json({ error: 'unknown_lesson' });
    const agent = typeof req.query.agent === 'string' && req.query.agent !== '' ? req.query.agent : undefined;
    if (agent !== undefined && !TOKEN_ID.test(agent)) return void res.status(400).json({ error: 'invalid_token_id' });
    const state = load();
    const { rewardMicroCcd, status, enabled, paidMicroCcd, transaction, explorerUrl } = row(state, lesson, agent, new Date());
    res.json({ ...publicLesson(lesson), rewardMicroCcd, status, enabled, paidMicroCcd, transaction, explorerUrl });
  });

  // The parent sets a lesson's reward or switches the topic on or off. Nothing is sent on chain.
  router.put('/lessons/:id', (req, res) => {
    const lesson = lessonById(req.params.id);
    if (!lesson) return void res.status(404).json({ error: 'unknown_lesson' });
    const body = (req.body ?? {}) as { rewardMicroCcd?: unknown; enabled?: unknown };
    const keys = Object.keys(body);
    if (!keys.length || keys.some((key) => key !== 'rewardMicroCcd' && key !== 'enabled')) return void res.status(400).json({ error: 'invalid_request' });
    if (body.enabled !== undefined && typeof body.enabled !== 'boolean') return void res.status(400).json({ error: 'invalid_request' });
    if (body.rewardMicroCcd !== undefined) {
      if (typeof body.rewardMicroCcd !== 'string' || !/^\d{1,9}$/.test(body.rewardMicroCcd)) return void res.status(400).json({ error: 'invalid_request' });
      if (BigInt(body.rewardMicroCcd) > MAX_REWARD) return void res.status(400).json({ error: 'reward_too_large', maxRewardMicroCcd: MAX_REWARD.toString() });
    }
    const state = change((s) => {
      const setting = (s.lessons[lesson.id] ??= {});
      if (typeof body.rewardMicroCcd === 'string') setting.rewardMicroCcd = BigInt(body.rewardMicroCcd).toString();
      if (typeof body.enabled === 'boolean') setting.enabled = body.enabled;
      return s;
    });
    const { id, title, rewardMicroCcd, enabled } = row(state, lesson, undefined, new Date());
    res.json({ id, title, rewardMicroCcd, enabled });
  });

  /** Pays the reward for a full score, if the rules allow it. Never throws. */
  async function reward(tokenId: string, lesson: Lesson): Promise<Answer> {
    let claimed = false;
    let sending = false;
    try {
      // Read fresh, not from the cache: a parent who has just revoked the agent must not see it paid.
      const record = await registry<RegistryRecord | null>('agent_of', { token_id: tokenId });
      if (!record) return { status: 404, body: { error: 'not_found' } };
      if (record.owner_account !== parent.address) return { status: 403, body: { error: 'not_your_agent' } };
      if (record.status !== 'Active') return { status: 403, body: { error: 'agent_revoked' } };
      if (!record.agent_wallet) return { status: 409, body: { error: 'agent_has_no_wallet' } };
      const wallet = record.agent_wallet;
      const before = await chainBalance(wallet).catch(() => null);

      // Decide and claim in one synchronous step: of two requests at once, only one gets 'pay'.
      const now = new Date();
      const step = change((state) => {
        if (!enabledOf(state, lesson.id)) return { decision: 'off' as const, amount: 0n, earned: 0n };
        const amount = rewardOf(state, lesson.id);
        const decision = decide(state, tokenId, lesson.id, amount, now);
        if (decision === 'pay') claim(state, tokenId, lesson.id, amount, now);
        return { decision, amount, earned: earnedToday(state, tokenId, now) };
      });

      if (step.decision === 'off') return { status: 403, body: { error: 'lesson_off' } };
      if (step.decision === 'in_progress') return { status: 409, body: { error: 'reward_in_progress' } };
      if (step.decision === 'already_done') return { status: 200, body: alreadyDone(tokenId, lesson) };
      if (step.decision === 'daily_cap') {
        return {
          status: 200,
          body: { outcome: 'daily_cap', lessonId: lesson.id, rewardMicroCcd: step.amount.toString(), earnedTodayMicroCcd: step.earned.toString(), dailyCapMicroCcd: DAILY_CAP.toString() },
        };
      }
      if (step.amount === 0n) {
        return { status: 200, body: { outcome: 'paid', lessonId: lesson.id, rewardMicroCcd: '0', transaction: null, explorerUrl: null, balanceBeforeMicroCcd: before?.toString() ?? null, balanceMicroCcd: before?.toString() ?? null } };
      }

      claimed = true;
      // An earlier attempt may have paid without us hearing back (a dropped connection, a restart mid-payment).
      // The chain is the record, so look there before paying. If it cannot be read, pay nothing this time.
      const events = await agentTimeline({ tokenId, agentAddress: wallet, auditAddress: account('sponsor').address });
      const earlier = events.find((e) => e.type === 'earn' && e.itemId === lesson.id);
      if (earlier) {
        change((state) => settle(state, tokenId, lesson.id, earlier.transaction));
        claimed = false;
        return { status: 200, body: alreadyDone(tokenId, lesson) };
      }
      sending = true;
      const transaction = await inOrder(treasury.address, () => transferWithMemo(treasury, wallet, step.amount, { v: 1, t: 'earn', a: tokenId, i: lesson.id }));
      change((state) => settle(state, tokenId, lesson.id, transaction));
      claimed = false;
      clearCache();
      const after = await chainBalance(wallet).catch(() => null);
      // The node can lag a moment behind the transaction it just finalised; never show a jar that did not go up.
      const expected = before !== null ? before + step.amount : null;
      const balance = after !== null && (expected === null || after >= expected) ? after : expected;
      return {
        status: 200,
        body: {
          outcome: 'paid',
          lessonId: lesson.id,
          rewardMicroCcd: step.amount.toString(),
          transaction,
          explorerUrl: explorerTx(transaction),
          balanceBeforeMicroCcd: before?.toString() ?? null,
          balanceMicroCcd: balance?.toString() ?? null,
        },
      };
    } catch (err) {
      console.error('lesson reward failed:', err);
      // Once the transfer has been handed to the chain its fate is unknown, so the claim stays until it
      // expires; the next attempt then checks the chain first. Before that point nothing was sent.
      if (claimed && !sending) change((state) => release(state, tokenId, lesson.id));
      return { status: 502, body: { error: String((err as Error).message ?? err) } };
    }
  }

  function alreadyDone(tokenId: string, lesson: Lesson): Record<string, unknown> {
    const entry = completionOf(load(), tokenId, lesson.id, new Date());
    return {
      outcome: 'already_done',
      lessonId: lesson.id,
      rewardMicroCcd: entry?.rewardMicroCcd ?? null,
      transaction: entry?.transaction ?? null,
      explorerUrl: entry?.transaction ? explorerTx(entry.transaction) : null,
    };
  }

  // A reward takes 10 to 35 seconds on testnet, longer than the web proxy waits. A full score gets a
  // ticket at once (202) and the page asks for the answer below.
  const KEEP_MS = 15 * 60_000;
  const MAX_TICKETS = 500;
  const tickets = new Map<string, { at: number; tokenId: string; lessonId: string; answer?: Answer }>();
  const sweep = () => {
    for (const [id, ticket] of tickets) if (Date.now() - ticket.at > KEEP_MS) tickets.delete(id);
  };

  router.post('/agents/:tokenId/lessons/:lessonId/complete', (req, res) => {
    const { tokenId, lessonId } = req.params;
    if (!TOKEN_ID.test(tokenId)) return void res.status(400).json({ error: 'invalid_token_id' });
    const lesson = lessonById(lessonId);
    if (!lesson) return void res.status(404).json({ error: 'unknown_lesson' });
    const body = (req.body ?? {}) as { answers?: unknown };
    const marked = Object.keys(body).length === 1 ? markAnswers(lesson, body.answers) : undefined;
    if (!marked) return void res.status(400).json({ error: 'invalid_answers' });

    const state = load();
    if (!enabledOf(state, lesson.id)) return void res.status(403).json({ error: 'lesson_off' });
    // Not a full score: say which questions to look at again. No payment, and the child can try again.
    if (!marked.passed) {
      return void res.json({ outcome: 'try_again', lessonId: lesson.id, correct: marked.correct, total: marked.total, wrong: marked.wrong });
    }
    const entry = completionOf(state, tokenId, lesson.id, new Date());
    if (entry && !entry.pending) return void res.json(alreadyDone(tokenId, lesson));
    if (!canSign()) return void res.status(403).json({ error: 'treasury_key_not_held_here' });

    sweep();
    if (tickets.size >= MAX_TICKETS) return void res.status(503).json({ error: 'too_many_rewards_in_progress' });
    const id = randomUUID();
    const ticket: { at: number; tokenId: string; lessonId: string; answer?: Answer } = { at: Date.now(), tokenId, lessonId: lesson.id };
    tickets.set(id, ticket);
    void reward(tokenId, lesson).then((answer) => {
      ticket.answer = answer;
    });
    res.status(202).json({ status: 'pending', id });
  });

  // The answer to a completion that got a ticket. Kept for 15 minutes.
  router.get('/agents/:tokenId/lessons/:lessonId/completions/:id', (req, res) => {
    const ticket = tickets.get(req.params.id);
    if (!ticket || ticket.tokenId !== req.params.tokenId || ticket.lessonId !== req.params.lessonId) return void res.status(404).json({ error: 'unknown_completion' });
    if (!ticket.answer) return void res.json({ status: 'pending' });
    res.json({ status: 'done', httpStatus: ticket.answer.status, result: ticket.answer.body });
  });

  return router;
}
