// The parent's 18+ proof and its on-chain record.
//
// How it fits together:
//  1. The parent proves "over 18" from their wallet (Concordium Verify & Access). Concordium's verifier
//     service checks the zero-knowledge proof and anchors an audit record on chain.
//  2. This API checks that the proof came from the parent's own account, then the verifier account
//     writes an attestation naming that account (packages/concordium/src/attest.ts).
//  3. The parent sets `jb.adultProof` on each agent to the attestation's transaction hash.
//  4. A shop's guard follows that pointer and accepts it only if a trusted verifier wrote it and it
//     names the agent's owner. Writing the rule by hand proves nothing.
//
// Step 1 needs a wallet. Until one is connected, `/proof/dev-attest` (development only) writes an
// attestation marked `dev-simulated` so the rest can be exercised. It is not a proof and says so.
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Router } from 'express';
import { AccountAddress, CredentialRegistrationId } from '@concordium/web-sdk';
import {
  JELLYBEAN_VERIFIER,
  REGISTRY_NETWORK,
  RULE_KEYS,
  SIMULATED_PROOF,
  account,
  checkAdultProof,
  client,
  explorerAccount,
  explorerTx,
  getRule,
  registry,
  setRule,
  simulatedProofAllowed,
  walletRefusal,
  writeAttestation,
  type Account,
  type AdultProofCheck,
} from '@jellybean/concordium';
import { cached, clearCache, profileOf } from './family.ts';
import { currentFamily, describedAs, stateFile } from './family-context.ts';
import { canSign, devSigner, fail, inOrder, signing } from './shared.ts';

interface RegistryRecord {
  token_id: string | number;
  owner_account: string;
  status: string;
}

/** What this service remembers about a parent's attestation. The chain is the authority; this is only where to look. */
interface StoredAttestation {
  transaction: string;
  proofReference: string;
  at: string;
}

/** Where the current family's attestation is remembered. */
const proofFile = () => stateFile('proof.json');
const SIMULATED_NOTICE =
  'Simulated proof for testing on testnet. No 18+ proof was made: the attestation is marked "dev-simulated" on chain and only shops that allow simulated proofs accept it.';

function readState(): Record<string, StoredAttestation> {
  if (!existsSync(proofFile())) return {};
  try {
    return JSON.parse(readFileSync(proofFile(), 'utf8')) as Record<string, StoredAttestation>;
  } catch {
    return {};
  }
}

function remember(owner: string, entry: StoredAttestation): void {
  const all = { ...readState(), [owner]: entry };
  const tmp = join(currentFamily().dir, `.proof.${process.pid}.tmp`);
  writeFileSync(tmp, JSON.stringify(all, null, 2), { mode: 0o600 });
  renameSync(tmp, proofFile());
}

// ---- Concordium verifier service (Verify & Access) ----

const VERIFIER_SERVICE_URL = (process.env.VERIFIER_SERVICE_URL ?? 'http://localhost:8000').replace(/\/+$/, '');
/** Shown to the wallet as the site asking for the proof. */
const PROOF_RESOURCE_ID = process.env.PROOF_RESOURCE_ID ?? process.env.PUBLIC_APP_URL ?? 'http://localhost:3000';
const REQUEST_TTL_MS = 10 * 60_000;
const MIN_AGE = 18;

/** Identity providers whose identities count. Testnet identities are issued without document checks. */
const issuers = () => [0, 1, 2, 3].map((index) => `did:ccd:${REGISTRY_NETWORK}:idp:${index}`);

/** The latest birthdate (YYYYMMDD) of someone who is 18 today. */
export function adultCutoff(now = new Date()): string {
  const d = new Date(Date.UTC(now.getUTCFullYear() - MIN_AGE, now.getUTCMonth(), now.getUTCDate()));
  return d.toISOString().slice(0, 10).replaceAll('-', '');
}

/** The context string anchored with the request. It names the account the proof is for. */
export const proofContext = (owner: string) => `jellybean:adult:v1:${owner}`;

class VerifierServiceError extends Error {
  constructor(
    message: string,
    readonly unreachable = false,
  ) {
    super(message);
  }
}

async function verifierService<T>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${VERIFIER_SERVICE_URL}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(40_000),
    });
  } catch (err) {
    throw new VerifierServiceError(`The verifier service at ${VERIFIER_SERVICE_URL} could not be reached (${(err as Error).message}). See infra/verifier.`, true);
  }
  const text = await res.text();
  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    json = undefined;
  }
  if (!res.ok) {
    // The service hides its reason behind a plain 500. The usual one: its account cannot pay for the anchor.
    if (res.status >= 500) {
      const left = await client
        .getAccountInfo(AccountAddress.fromBase58(JELLYBEAN_VERIFIER))
        .then((info) => info.accountAmount.microCcdAmount, () => null);
      if (left !== null && left < 20_000_000n) {
        throw new VerifierServiceError(`The verifier account ${JELLYBEAN_VERIFIER} has ${Number(left) / 1e6} CCD left, too little to anchor a proof (about 15 CCD each). Send it test CCD and try again.`);
      }
    }
    throw new VerifierServiceError(`The verifier service answered HTTP ${res.status}: ${json?.error?.message ?? text.slice(0, 200)}`);
  }
  return json as T;
}

/**
 * The body for the verifier service's create-verification-request.
 *
 * The claim source is `accountCredential` only. An identity-based proof carries a one-off id and
 * names no account, so anyone over 18 could make one for someone else's account. An account-based
 * proof names the credential it was made from, and that credential belongs to exactly one account.
 */
export function adultProofRequest(owner: string, connectionId: string) {
  return {
    connectionId,
    resourceId: PROOF_RESOURCE_ID,
    contextString: proofContext(owner),
    publicInfo: { app: 'jellybean', purpose: 'adult', account: owner },
    requestedClaims: [
      {
        type: 'identity',
        source: ['accountCredential'],
        issuers: issuers(),
        statements: [{ type: 'AttributeInRange', attributeTag: 'dob', lower: '18000101', upper: adultCutoff() }],
      },
    ],
  };
}

/** The wallet may wrap the presentation; the verifier service wants the presentation itself. */
function unwrapPresentation(presentation: any): any {
  const inner = presentation?.verifiablePresentationJson ?? presentation;
  return typeof inner === 'string' ? JSON.parse(inner) : inner;
}

/**
 * Which accounts made the 18+ statement in a presentation. Only account-based credentials count:
 * each names its credential id, which the chain maps to one account. The verifier service has
 * already checked the zero-knowledge proof against that credential's commitments on chain.
 */
export async function provingAccounts(presentation: any, cutoff: string, resolve: (credId: string) => Promise<string | null>): Promise<string[]> {
  const accounts: string[] = [];
  for (const credential of Array.isArray(presentation?.verifiableCredential) ? presentation.verifiableCredential : []) {
    if (!Array.isArray(credential?.type) || !credential.type.includes('ConcordiumAccountBasedCredential')) continue;
    const id = String(credential.credentialSubject?.id ?? '').match(new RegExp(`^did:ccd:${REGISTRY_NETWORK}:cred:([0-9a-fA-F]{96})$`));
    if (!id) continue;
    const statements: any[] = Array.isArray(credential.credentialSubject?.statement) ? credential.credentialSubject.statement : [];
    const adult = statements.some(
      (s) => s?.type === 'AttributeInRange' && s.attributeTag === 'dob' && /^\d{8}$/.test(String(s.upper)) && String(s.upper) <= cutoff,
    );
    if (!adult) continue;
    const address = await resolve(id[1].toLowerCase());
    if (address) accounts.push(address);
  }
  return accounts;
}

/** The account a credential id belongs to, read from chain. Null if there is none. */
async function accountOfCredential(credId: string): Promise<string | null> {
  try {
    const info = await client.getAccountInfo(CredentialRegistrationId.fromHexString(credId));
    return info.accountAddress.address;
  } catch (err) {
    if ((err as { code?: string }).code === 'NOT_FOUND') return null;
    throw err;
  }
}

// ---- routes ----

type JobResult = { status: number; body: Record<string, unknown> };

export function proofRoutes() {
  const router = Router();
  const parent = currentFamily().owner;
  const allowSimulated = simulatedProofAllowed();
  const check = (value: string | null, owner: string) => checkAdultProof(value, owner, { allowSimulatedProof: allowSimulated });

  /** The verifier's key, when this service holds it. A deployment without it can read but not attest. */
  const verifierAccount = (): Account | undefined => {
    try {
      const held = account(process.env.JB_VERIFIER_ACCOUNT ?? 'verifier');
      return held.address === JELLYBEAN_VERIFIER ? held : undefined;
    } catch {
      return undefined;
    }
  };

  const owned = async () =>
    (await cached('owned', () => registry<{ agents: RegistryRecord[] }>('agents_by_owner', { owner_account: parent.address }))).agents ?? [];

  /** Each agent the parent owns, with its rule and whether the rule passes the same check a shop makes. */
  async function agentProofs() {
    return Promise.all(
      (await owned()).map(async (record) => {
        const tokenId = String(record.token_id);
        const value = await getRule(tokenId, RULE_KEYS.adultProof);
        return { tokenId, revoked: record.status !== 'Active', value, proof: await check(value, parent.address) };
      }),
    );
  }

  /** The parent's attestation, if a valid one exists: the one this service wrote, else one an agent already points to. */
  async function currentAttestation(agents: { proof: AdultProofCheck }[]): Promise<Extract<AdultProofCheck, { ok: true }> | { ok: false; unreadable: boolean; simulatedButNotAllowed: string | null }> {
    const stored = readState()[parent.address];
    const fromState = stored ? await check(stored.transaction, parent.address) : undefined;
    if (fromState?.ok) return fromState;
    const fromAgent = agents.map((a) => a.proof).find((p) => p.ok);
    if (fromAgent?.ok) return fromAgent;
    const all = [fromState, ...agents.map((a) => a.proof)];
    return {
      ok: false,
      unreadable: all.some((p) => p && !p.ok && p.problem === 'chain_unreachable'),
      simulatedButNotAllowed: all.find((p) => p && !p.ok && p.problem === 'simulated')?.transaction ?? null,
    };
  }

  const describe = (proof: Extract<AdultProofCheck, { ok: true }>) => ({
    transaction: proof.transaction,
    explorerUrl: proof.explorerUrl,
    verifier: proof.verifier,
    simulated: proof.simulated,
    /** The audit anchor Concordium's verifier service wrote for the proof. Null for a simulated attestation. */
    proofTransaction: proof.simulated ? null : proof.proofReference,
    proofUrl: proof.simulated ? null : explorerTx(proof.proofReference),
  });

  // Where the parent's proof stands, read from chain.
  router.get('/proof/status', async (_req, res) => {
    try {
      const agents = await agentProofs();
      const attestation = await currentAttestation(agents);
      res.json({
        parent: { address: parent.address, url: explorerAccount(parent.address) },
        verifier: { address: JELLYBEAN_VERIFIER, url: explorerAccount(JELLYBEAN_VERIFIER) },
        attested: attestation.ok,
        simulated: attestation.ok ? attestation.simulated : false,
        attestation: attestation.ok ? describe(attestation) : null,
        /** True when the chain could not be read, so "not attested" may be wrong. */
        unreadable: attestation.ok ? false : attestation.unreadable,
        /** A simulated attestation exists but this deployment does not accept simulated proofs. */
        simulatedNotAccepted: attestation.ok ? null : attestation.simulatedButNotAllowed,
        agents: agents.map((a) => ({
          tokenId: a.tokenId,
          profile: profileOf(a.tokenId),
          revoked: a.revoked,
          adultProof: a.value,
          valid: a.proof.ok,
          simulated: Boolean(a.proof.simulated),
          problem: a.proof.ok ? null : a.proof.problem,
          detail: a.proof.ok ? null : a.proof.detail,
        })),
        // An agent still pointing at a simulated record needs moving once a real proof exists.
        needsApply: attestation.ok ? agents.filter((a) => !a.revoked && (!a.proof.ok || (a.proof.simulated && !attestation.simulated))).map((a) => a.tokenId) : [],
        allowSimulatedProof: allowSimulated,
        devSigner: canSign(),
        signing: signing(),
        /** The simulated proof (`/proof/dev-attest`) exists for the demo family only. */
        simulatedProofAvailable: currentFamily().demo && devSigner,
        /** The wallet step (request + verify below) is written but no wallet is wired to it in this build. */
        walletProof: { connected: false, verifierService: VERIFIER_SERVICE_URL },
      });
    } catch (err) {
      fail(res, err);
    }
  });

  // Slow work answers 202 with a ticket; the page polls /proof/jobs/:id (see shop.ts for the pattern).
  const KEEP_MS = 15 * 60_000;
  const jobs = new Map<string, { at: number; result?: JobResult }>();
  function start(res: import('express').Response, work: () => Promise<JobResult>): void {
    for (const [id, job] of jobs) if (Date.now() - job.at > KEEP_MS) jobs.delete(id);
    const id = randomUUID();
    const job: { at: number; result?: JobResult } = { at: Date.now() };
    jobs.set(id, job);
    void work()
      .catch((err): JobResult => {
        console.error('proof job failed:', err);
        return { status: 502, body: { error: String((err as Error).message ?? err) } };
      })
      .then((result) => {
        job.result = result;
      });
    res.status(202).json({ status: 'pending', id });
  }

  router.get('/proof/jobs/:id', (req, res) => {
    const job = jobs.get(req.params.id);
    if (!job) return void res.status(404).json({ error: 'unknown_job' });
    if (!job.result) return void res.json({ status: 'pending' });
    res.json({ status: 'done', httpStatus: job.result.status, result: job.result.body });
  });

  /** One job per kind at a time: a second click joins nothing and is told to wait. */
  const busy = new Set<string>();
  const once = (kind: string, work: () => Promise<JobResult>) => async (): Promise<JobResult> => {
    busy.add(kind);
    try {
      return await work();
    } finally {
      busy.delete(kind);
    }
  };

  async function attest(proofReference: string): Promise<{ transaction: string }> {
    const verifier = verifierAccount();
    if (!verifier) throw new Error('This service does not hold the verifier account\'s key, so it cannot write an attestation.');
    const send = () => inOrder(verifier.address, () => writeAttestation(verifier, parent.address, proofReference));
    let transaction: string;
    try {
      transaction = await send();
    } catch (err) {
      // Another process may have used the verifier account at the same moment.
      if (!/nonce|duplicate/i.test(String((err as Error).message ?? err))) throw err;
      await new Promise((resolve) => setTimeout(resolve, 4000));
      transaction = await send();
    }
    remember(parent.address, { transaction, proofReference, at: new Date().toISOString() });
    clearCache();
    return { transaction };
  }

  // Sets jb.adultProof on every agent the parent owns that is not revoked and lacks a valid one.
  // One transaction per agent, signed by the parent.
  router.post('/proof/apply', async (_req, res) => {
    if (!canSign()) return void res.status(403).json({ error: 'sign_in_your_wallet' });
    if (busy.has('apply')) return void res.status(409).json({ error: 'already_in_progress' });
    start(
      res,
      once('apply', async () => {
        const agents = await agentProofs();
        const attestation = await currentAttestation(agents);
        if (!attestation.ok) return { status: attestation.unreadable ? 502 : 409, body: { error: attestation.unreadable ? 'chain_unreachable' : 'no_attestation' } };
        const applied: { tokenId: string; transaction: string; explorerUrl: string }[] = [];
        const failed: { tokenId: string; error: string }[] = [];
        const outOfDate = (a: (typeof agents)[number]) => !a.proof.ok || (a.proof.simulated && !attestation.simulated);
        for (const agent of agents.filter((a) => !a.revoked && outOfDate(a))) {
          const send = () =>
            inOrder(parent.address, () =>
              describedAs(`Attach your 18+ proof to ${profileOf(agent.tokenId).agent}`, () => setRule(parent, agent.tokenId, RULE_KEYS.adultProof, attestation.transaction)),
            );
          try {
            let transaction: string;
            try {
              transaction = await send();
            } catch (err) {
              if (walletRefusal(err) || !/nonce|duplicate/i.test(String((err as Error).message ?? err))) throw err;
              await new Promise((resolve) => setTimeout(resolve, 4000));
              transaction = await send();
            }
            applied.push({ tokenId: agent.tokenId, transaction, explorerUrl: explorerTx(transaction) });
          } catch (err) {
            failed.push({ tokenId: agent.tokenId, error: String((err as Error).message ?? err) });
          }
        }
        clearCache();
        return {
          status: failed.length && !applied.length ? 502 : 200,
          body: {
            attestation: describe(attestation),
            applied,
            failed,
            alreadyValid: agents.filter((a) => !outOfDate(a)).map((a) => a.tokenId),
            skippedRevoked: agents.filter((a) => a.revoked && !a.proof.ok).map((a) => a.tokenId),
            ...(attestation.simulated ? { simulated: true, notice: SIMULATED_NOTICE } : {}),
          },
        };
      }),
    );
  });

  // DEVELOPMENT ONLY. Writes an attestation for the dev parent WITHOUT any proof, marked
  // `dev-simulated` on chain. It exists so the rest of the flow can be shown before a wallet is connected.
  // A family that signed in with a wallet never gets one: its parent makes the real proof.
  router.post('/proof/dev-attest', async (_req, res) => {
    if (!devSigner || !currentFamily().demo) return void res.status(404).json({ error: 'not_available' });
    if (busy.has('attest')) return void res.status(409).json({ error: 'already_in_progress' });
    start(
      res,
      once('attest', async () => {
        const existing = await currentAttestation(await agentProofs());
        if (existing.ok) {
          return { status: 200, body: { created: false, attestation: describe(existing), simulated: existing.simulated, ...(existing.simulated ? { notice: SIMULATED_NOTICE } : {}) } };
        }
        if (existing.unreadable) return { status: 502, body: { error: 'chain_unreachable' } };
        // One already exists but this deployment does not accept simulated proofs: do not write another.
        if (existing.simulatedButNotAllowed) return { status: 409, body: { error: 'simulated_proofs_not_accepted', transaction: existing.simulatedButNotAllowed } };
        const { transaction } = await attest(SIMULATED_PROOF);
        const written = await check(transaction, parent.address);
        return {
          status: 200,
          body: {
            created: true,
            simulated: true,
            notice: SIMULATED_NOTICE,
            attestation: written.ok ? describe(written) : { transaction, explorerUrl: explorerTx(transaction), verifier: JELLYBEAN_VERIFIER, simulated: true, proofTransaction: null, proofUrl: null },
          },
        };
      }),
    );
  });

  // ---- The real path: Concordium Verify & Access. Written from the service's source and docs; see infra/verifier/README.md
  // for exactly what has been run against the live service and what has not. ----

  /** Requests waiting for the wallet's answer. The request is kept here, never taken back from the browser. */
  const pending = new Map<string, { at: number; owner: string; cutoff: string; verificationRequest: unknown }>();

  // Step 1: ask the verifier service for an anchored 18+ request to hand to the wallet.
  // Body: { connectionId } - the WalletConnect session topic (or any id for the wallet connection).
  router.post('/proof/request', async (req, res) => {
    const { connectionId } = (req.body ?? {}) as { connectionId?: unknown };
    if (typeof connectionId !== 'string' || !/^[\w.:-]{1,128}$/.test(connectionId)) return void res.status(400).json({ error: 'invalid_request' });
    for (const [id, p] of pending) if (Date.now() - p.at > REQUEST_TTL_MS) pending.delete(id);
    if (pending.size >= 200) return void res.status(503).json({ error: 'too_many_requests_in_progress' });
    try {
      const body = adultProofRequest(parent.address, connectionId);
      const verificationRequest = await verifierService<unknown>('/verifiable-presentations/create-verification-request', body);
      const id = randomUUID();
      pending.set(id, { at: Date.now(), owner: parent.address, cutoff: body.requestedClaims[0].statements[0].upper, verificationRequest });
      res.json({ id, account: parent.address, verificationRequest, expiresAt: new Date(Date.now() + REQUEST_TTL_MS).toISOString() });
    } catch (err) {
      if (err instanceof VerifierServiceError && err.unreachable) return void res.status(503).json({ error: 'verifier_service_unavailable', detail: err.message });
      fail(res, err);
    }
  });

  // Step 2: the wallet's presentation. Body: { id, presentation }.
  // Checks it through the verifier service, checks it was made from the parent's own account, then writes the attestation.
  router.post('/proof/verify', async (req, res) => {
    const { id, presentation } = (req.body ?? {}) as { id?: unknown; presentation?: unknown };
    if (typeof id !== 'string' || presentation == null || typeof presentation !== 'object') return void res.status(400).json({ error: 'invalid_request' });
    const request = pending.get(id);
    // A request is good for one answer.
    pending.delete(id);
    if (!request || Date.now() - request.at > REQUEST_TTL_MS) return void res.status(410).json({ error: 'request_expired' });
    if (!verifierAccount()) return void res.status(503).json({ error: 'verifier_key_not_held' });

    start(res, async () => {
      let unwrapped: unknown;
      try {
        unwrapped = unwrapPresentation(presentation);
      } catch {
        return { status: 400, body: { error: 'invalid_presentation' } };
      }
      let verdict: { result?: unknown; anchorTransactionHash?: string | null };
      try {
        verdict = await verifierService('/verifiable-presentations/verify', {
          auditRecordId: id,
          publicInfo: { app: 'jellybean', purpose: 'adult', account: request.owner },
          presentation: unwrapped,
          // The request this service created and kept, not one supplied by the browser.
          verificationRequest: request.verificationRequest,
        });
      } catch (err) {
        if (err instanceof VerifierServiceError && err.unreachable) return { status: 503, body: { error: 'verifier_service_unavailable', detail: err.message } };
        return { status: 422, body: { error: 'proof_not_accepted', detail: (err as Error).message } };
      }
      if (verdict.result !== 'verified' || typeof verdict.anchorTransactionHash !== 'string' || !/^[0-9a-f]{64}$/.test(verdict.anchorTransactionHash)) {
        return { status: 422, body: { error: 'proof_failed', detail: verdict.result ?? null } };
      }
      // The service has checked the proof against the request. What it cannot know is whose account we
      // wanted: that is checked here, from the credential the proof names.
      const accounts = await provingAccounts(unwrapped, request.cutoff, accountOfCredential);
      if (!accounts.includes(request.owner)) {
        return { status: 422, body: { error: 'proof_is_for_another_account', detail: 'The proof was valid but was not made from the account that owns the agents.', provedBy: accounts } };
      }
      const { transaction } = await attest(verdict.anchorTransactionHash);
      return {
        status: 200,
        body: {
          attested: true,
          simulated: false,
          attestation: {
            transaction,
            explorerUrl: explorerTx(transaction),
            verifier: JELLYBEAN_VERIFIER,
            simulated: false,
            proofTransaction: verdict.anchorTransactionHash,
            proofUrl: explorerTx(verdict.anchorTransactionHash),
          },
        },
      };
    });
  });

  /** The parent's valid attestation, if there is one. Agent creation writes it into the new agent's registration. */
  const parentAttestation = async () => currentAttestation(await agentProofs());
  return Object.assign(router, { parentAttestation });
}
