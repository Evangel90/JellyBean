// One family per parent account.
//
// The demo family is the one this server has always run: the server holds its parent key and signs
// for it. A real family signs in with the parent's own Concordium wallet: the server holds no parent
// key, and every transaction the parent must sign is handed to their wallet (see `askWallet`).
//
// Each request belongs to one family, named by the `x-jb-family` header that the web app sets from
// the signed-in session (the API key protects that header from anyone else). The family is kept in
// AsyncLocalStorage, so code deep inside a route, or a job a route started, can ask for it.
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Request } from 'express';
import { AccountAddress } from '@concordium/web-sdk';
import { SECRETS_DIR, account, confirmWalletCall, createAgentAccount, externalAccount, loadState, toWalletCall, type Account, type BuiltCall, type WalletCall } from '@jellybean/concordium';

export const FAMILY_HEADER = 'x-jb-family';
export const DEMO = 'demo';
/** How long a parent has to approve a transaction in their wallet. Shorter than the web proxy's wait. */
export const WALLET_WAIT_MS = 100_000;

export interface PendingSignature {
  id: string;
  /** What the parent is approving, in a few words: "Register Bean", "Pause Bean". */
  label: string;
  call: WalletCall;
  askedAt: string;
}

export interface Family {
  /** 'demo', or the parent's account address. */
  id: string;
  demo: boolean;
  /** The parent's account. In a real family its key is in the parent's wallet (`owner.external` is set). */
  owner: Account;
  /** The family jar: an account this server holds, which pays allowances, top-ups and lesson rewards. */
  jar: Account;
  /** Where this family's state files live. */
  dir: string;
  /** Short-lived values read from chain, kept per family. */
  cache: Map<string, unknown>;
  /** Transactions waiting for the parent's wallet. */
  pending: Map<string, PendingSignature & { built: BuiltCall; settle: (hash: string) => void; refuse: (reason: Error) => void }>;
}

const families = new Map<string, Promise<Family>>();
const store = new AsyncLocalStorage<Family>();
const labels = new AsyncLocalStorage<string>();

const isAddress = (value: string) => {
  try {
    AccountAddress.fromBase58(value);
    return /^[1-9A-HJ-NP-Za-km-z]{50}$/.test(value);
  } catch {
    return false;
  }
};

/** The family named by a request, or null when the header is not 'demo' or a Concordium address. No header means the demo family. */
export function familyIdOf(req: Pick<Request, 'headers'>): string | null {
  const raw = req.headers[FAMILY_HEADER];
  const value = (Array.isArray(raw) ? raw[0] : raw)?.trim();
  if (!value || value === DEMO) return DEMO;
  return isAddress(value) ? value : null;
}

const jarName = (address: string) => `jar-${address}`;

function demoFamily(): Family {
  return { id: DEMO, demo: true, owner: account('parent'), jar: account('treasury'), dir: SECRETS_DIR, cache: new Map(), pending: new Map() };
}

async function realFamily(address: string): Promise<Family> {
  const dir = join(SECRETS_DIR, 'families', address);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  // The jar is made once, the first time the parent signs in. Creating an account costs nothing.
  const name = jarName(address);
  if (!loadState()?.accounts[name]) await createAgentAccount(name);
  const family: Family = {
    id: address,
    demo: false,
    owner: externalAccount(address, (built) => askWallet(family, built)),
    jar: account(name),
    dir,
    cache: new Map(),
    pending: new Map(),
  };
  return family;
}

/** The family for an id from `familyIdOf`. A real family's jar account is created on first use, which takes a few seconds. */
export function family(id: string): Promise<Family> {
  let hit = families.get(id);
  if (!hit) {
    hit = id === DEMO ? Promise.resolve(demoFamily()) : realFamily(id);
    families.set(id, hit);
    hit.catch(() => families.delete(id));
  }
  return hit;
}

/** True for the demo family and for a family that has signed in before. Looking does not create anything. */
export const knownFamily = (id: string): boolean => id === DEMO || families.has(id) || existsSync(join(SECRETS_DIR, 'families', id));

/** Runs `work` as a family. Everything it awaits, and every job it starts, sees that family as current. */
export function runAs<T>(who: Family, work: () => T): T {
  return store.run(who, work);
}

let fallback: Family | undefined;
/** The family the running code is working for. Outside any request (start-up, scripts) that is the demo family. */
export function currentFamily(): Family {
  return store.getStore() ?? (fallback ??= demoFamily());
}

/** The path of one of the current family's state files. Call it when reading or writing, not at module load. */
export const stateFile = (name: string) => join(currentFamily().dir, name);

/** Names the transactions sent inside `work`, so a parent's wallet prompt says what it is for. */
export function describedAs<T>(label: string, work: () => T): T {
  return labels.run(label, work);
}

/**
 * Hands a contract call to the parent's wallet and waits for it. Resolves with the transaction hash
 * once the wallet has sent it and the chain has finalized exactly that call.
 */
async function askWallet(who: Family, built: BuiltCall): Promise<string> {
  const call = await toWalletCall(built, who.owner.address);
  const id = randomUUID();
  return new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => {
      who.pending.delete(id);
      reject(new Error('wallet_not_answered: the transaction was not approved in the wallet in time. Nothing was sent.'));
    }, WALLET_WAIT_MS);
    const done = () => {
      clearTimeout(timer);
      who.pending.delete(id);
    };
    who.pending.set(id, {
      id,
      label: labels.getStore() ?? built.receive_name.split('.')[1] ?? 'Transaction',
      call,
      askedAt: new Date().toISOString(),
      built,
      settle: (hash) => {
        done();
        resolve(hash);
      },
      refuse: (reason) => {
        done();
        reject(reason);
      },
    });
  });
}

/** The wallet reports what happened to a request: the hash it sent, or that the parent said no. */
export async function answerWallet(who: Family, id: string, answer: { transaction?: unknown; rejected?: unknown }): Promise<{ ok: true; transaction: string } | { ok: false; error: string }> {
  const waiting = who.pending.get(id);
  if (!waiting) return { ok: false, error: 'unknown_request' };
  if (answer.rejected) {
    waiting.refuse(new Error('wallet_declined: the transaction was declined in the wallet. Nothing was sent.'));
    return { ok: false, error: 'declined' };
  }
  if (typeof answer.transaction !== 'string') return { ok: false, error: 'transaction_required' };
  try {
    const hash = await confirmWalletCall(answer.transaction, waiting.built, who.owner.address);
    waiting.settle(hash);
    return { ok: true, transaction: hash };
  } catch (err) {
    waiting.refuse(err as Error);
    return { ok: false, error: String((err as Error).message ?? err) };
  }
}
