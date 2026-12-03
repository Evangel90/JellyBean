// Creating a new child agent. It takes 30 to 90 seconds on testnet (an account, then two
// transactions from the parent), so it runs as a job the web app polls.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { Router } from 'express';
import {
  account,
  createAgentAccount,
  explorerAccount,
  explorerTx,
  registerAgent,
  transferWithMemo,
  type RegisterProgress,
} from '@jellybean/concordium';
import { saveProfile } from './family.ts';
import { currentFamily, describedAs, stateFile } from './family-context.ts';
import { canSign } from './shared.ts';

const AVATARS = ['grape', 'tangerine', 'mint', 'cherry', 'honey', 'sky'];
const AGE_BANDS = ['5-7', '8-12', '13-15', '16-17'];
/** Largest first top-up: 100 CCD, the same ceiling as a normal top-up. */
const MAX_TOPUP = 100_000_000n;

type StepKey = 'account' | 'register' | 'wallet' | 'topup';
type StepStatus = 'pending' | 'running' | 'done' | 'failed';

interface Step {
  key: StepKey;
  label: string;
  status: StepStatus;
  transaction?: string;
  explorerUrl?: string;
}

interface Input {
  child: string;
  agent: string;
  avatar: string;
  ageBand: string;
  maxPerPurchaseMicroCcd: string;
  initialTopUpMicroCcd?: string;
}

interface Job {
  id: string;
  status: 'running' | 'done' | 'failed';
  createdAt: string;
  input: Input;
  steps: Step[];
  /** Name of the agent's account in the dev wallet. */
  accountName: string;
  wallet?: string;
  progress: RegisterProgress;
  /** The parent's 18+ attestation, written into the registration. */
  adultProof?: string;
  tokenId?: string;
  badge?: string | null;
  error?: string;
}

// Jobs are kept on disk so a restart mid-creation can be retried from the step that stopped,
// instead of creating a second account and a second token. Each family has its own list.
const jobsFile = () => stateFile('create-jobs.json');
const KEEP = 20;

function loadJobs(): Map<string, Job> {
  const jobs = new Map<string, Job>();
  if (!existsSync(jobsFile())) return jobs;
  try {
    for (const job of JSON.parse(readFileSync(jobsFile(), 'utf8')) as Job[]) {
      // Anything still marked running belonged to a process that has gone.
      if (job.status === 'running') {
        job.status = 'failed';
        job.error = 'The server restarted while this was in progress.';
        for (const step of job.steps) if (step.status === 'running') step.status = 'failed';
      }
      jobs.set(job.id, job);
    }
  } catch (err) {
    console.error('could not read saved creation jobs:', (err as Error).message);
  }
  return jobs;
}

function parseInput(body: unknown): Input | string {
  const b = (body ?? {}) as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  const child = text(b.child);
  const agent = text(b.agent);
  if (!/^\p{L}{1,20}$/u.test(child)) return 'invalid_child_name';
  if (!/^[\p{L}\p{N}](?:[\p{L}\p{N} '-]{0,18}[\p{L}\p{N}])?$/u.test(agent)) return 'invalid_agent_name';
  if (typeof b.avatar !== 'string' || !AVATARS.includes(b.avatar)) return 'invalid_avatar';
  if (typeof b.ageBand !== 'string' || !AGE_BANDS.includes(b.ageBand)) return 'invalid_age_band';
  const limit = b.maxPerPurchaseMicroCcd;
  if (typeof limit !== 'string' || !/^\d{1,15}$/.test(limit) || BigInt(limit) <= 0n) return 'invalid_limit';
  const input: Input = { child, agent, avatar: b.avatar, ageBand: b.ageBand, maxPerPurchaseMicroCcd: BigInt(limit).toString() };
  const topUp = b.initialTopUpMicroCcd;
  if (topUp != null && topUp !== '' && topUp !== '0') {
    if (typeof topUp !== 'string' || !/^\d{1,15}$/.test(topUp)) return 'invalid_top_up';
    if (BigInt(topUp) > MAX_TOPUP) return 'top_up_out_of_range';
    if (BigInt(topUp) > 0n) input.initialTopUpMicroCcd = BigInt(topUp).toString();
  }
  return input;
}

/** Where the parent's 18+ proof stands. Given by the proof routes; without it, creation does not ask for a proof. */
type Attestation = () => Promise<{ ok: true; transaction: string; simulated: boolean } | { ok: false; unreadable: boolean }>;

export function createAgentRoutes(opts: { attestation?: Attestation } = {}) {
  const router = Router();
  const parent = currentFamily().owner;
  const treasury = currentFamily().jar;
  const jobs = loadJobs();

  const persist = () => {
    const list = [...jobs.values()].slice(-KEEP);
    const tmp = `${jobsFile()}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(list, null, 2), { mode: 0o600 });
    renameSync(tmp, jobsFile());
  };

  const view = (job: Job) => ({
    jobId: job.id,
    status: job.status,
    steps: job.steps,
    profile: { child: job.input.child, agent: job.input.agent, avatar: job.input.avatar },
    ageBand: job.input.ageBand,
    maxPerPurchaseMicroCcd: job.input.maxPerPurchaseMicroCcd,
    wallet: job.wallet,
    tokenId: job.tokenId,
    verifiedAdult: Boolean(job.adultProof),
    badge: job.badge ?? undefined,
    error: job.error,
  });

  const running = () => [...jobs.values()].find((job) => job.status === 'running');

  async function run(job: Job) {
    const { input } = job;
    const step = (key: StepKey) => job.steps.find((s) => s.key === key);
    const start = (s: Step) => {
      s.status = 'running';
      persist();
    };
    const finish = (s: Step, transaction?: string) => {
      s.status = 'done';
      if (transaction) {
        s.transaction = transaction;
        s.explorerUrl = explorerTx(transaction);
      }
      persist();
    };
    const profile = { child: input.child, agent: input.agent, avatar: input.avatar };

    try {
      const acct = step('account')!;
      if (acct.status !== 'done') {
        start(acct);
        const created = await createAgentAccount(job.accountName);
        job.wallet = created.address;
        acct.transaction = created.transaction;
        acct.explorerUrl = explorerAccount(created.address);
        finish(acct);
      }

      const register = step('register')!;
      const link = step('wallet')!;
      if (link.status !== 'done') {
        start(register.status === 'done' ? link : register);
        const result = await registerAgent(
          { owner: parent, agentAccount: account(job.accountName), ageBand: input.ageBand, maxPerPurchaseMicroCcd: input.maxPerPurchaseMicroCcd, adultProof: job.adultProof },
          {
            resume: job.progress,
            // What a parent's wallet shows for each of the two transactions.
            around: (which, send) => describedAs(which === 'register' ? `Register ${input.agent}` : `Link ${input.agent}'s wallet`, send),
            onProgress: (progress) => {
              job.progress = progress;
              if (progress.registerTx && !register.transaction) {
                register.transaction = progress.registerTx;
                register.explorerUrl = explorerTx(progress.registerTx);
              }
              if (progress.tokenId && register.status !== 'done') {
                job.tokenId = progress.tokenId;
                saveProfile(progress.tokenId, profile);
                register.status = 'done';
                link.status = 'running';
              }
              persist();
            },
          },
        );
        job.tokenId = result.tokenId;
        job.badge = result.badge;
        finish(link, result.transactions.setAgentWallet);
      }
      const tokenId = job.tokenId!;

      const topUp = step('topup');
      if (topUp && topUp.status !== 'done') {
        start(topUp);
        const send = () => transferWithMemo(treasury, job.wallet!, BigInt(input.initialTopUpMicroCcd!), { v: 1, t: 'allowance', a: tokenId });
        let transaction: string;
        try {
          transaction = await send();
        } catch (err) {
          // The family jar may be sending something else right now; a taken nonce is worth one more try.
          if (!/nonce|duplicate/i.test(String((err as Error).message ?? err))) throw err;
          await new Promise((resolve) => setTimeout(resolve, 4000));
          transaction = await send();
        }
        finish(topUp, transaction);
      }

      // Saving again clears the cached family view, which may have been read before the wallet was linked.
      saveProfile(tokenId, profile);
      job.status = 'done';
      job.error = undefined;
    } catch (err) {
      console.error(`creating agent (job ${job.id}) failed:`, err);
      for (const s of job.steps) if (s.status === 'running') s.status = 'failed';
      job.status = 'failed';
      job.error = String((err as Error).message ?? err);
    }
    persist();
  }

  router.post('/agents', async (req, res) => {
    const input = parseInput(req.body);
    if (typeof input === 'string') return void res.status(400).json({ error: input });
    if (!canSign()) return void res.status(403).json({ error: 'sign_in_your_wallet' });
    // The parent account's transactions must go out in nonce order, so one creation at a time.
    const busy = running();
    if (busy) return void res.status(409).json({ error: 'creation_in_progress', jobId: busy.id });

    // An agent is registered with its adult's 18+ proof or not at all: shops refuse an agent without one.
    let adultProof: string | undefined;
    if (opts.attestation) {
      const proof = await opts.attestation().catch(() => ({ ok: false as const, unreadable: true }));
      if (proof.ok) adultProof = proof.transaction;
      else return void res.status(proof.unreadable ? 502 : 409).json({ error: proof.unreadable ? 'proof_unreadable' : 'adult_proof_required' });
      const now = running();
      if (now) return void res.status(409).json({ error: 'creation_in_progress', jobId: now.id });
    }

    const id = randomBytes(8).toString('hex');
    const steps: Step[] = [
      { key: 'account', label: `Create ${input.agent}’s account`, status: 'pending' },
      { key: 'register', label: adultProof ? 'Register the agent with its rules and your 18+ proof' : 'Register the agent with its rules', status: 'pending' },
      { key: 'wallet', label: 'Link its wallet', status: 'pending' },
    ];
    if (input.initialTopUpMicroCcd) steps.push({ key: 'topup', label: 'First top-up from the family jar', status: 'pending' });
    const job: Job = { id, status: 'running', createdAt: new Date().toISOString(), input, steps, accountName: `agent-${id}`, progress: {}, adultProof };
    jobs.set(id, job);
    persist();
    void run(job);
    res.status(202).json({ jobId: id });
  });

  router.get('/agents/jobs/:jobId', (req, res) => {
    const job = jobs.get(req.params.jobId);
    if (!job) return void res.status(404).json({ error: 'not_found' });
    res.json(view(job));
  });

  // Picks a failed creation up from the step that stopped. Finished steps are not repeated.
  router.post('/agents/jobs/:jobId/retry', (req, res) => {
    const job = jobs.get(req.params.jobId);
    if (!job) return void res.status(404).json({ error: 'not_found' });
    if (job.status === 'done') return void res.status(409).json({ error: 'already_done' });
    if (!canSign()) return void res.status(403).json({ error: 'sign_in_your_wallet' });
    const busy = running();
    if (busy) return void res.status(409).json({ error: 'creation_in_progress', jobId: busy.id });
    job.status = 'running';
    job.error = undefined;
    for (const s of job.steps) if (s.status === 'failed') s.status = 'pending';
    persist();
    void run(job);
    res.status(202).json({ jobId: job.id });
  });

  return router;
}
