'use client';
// Who is signed in on this browser, read once from GET /api/families/me and shared by every screen.
// `signing` says who signs the parent's transactions: 'server' (the demo family; the server holds the
// key) or 'wallet' (a real family; the parent's own wallet signs). An API that does not say is the
// older kind, which only ever had the demo family, so a missing value means 'server'.
import { useSyncExternalStore } from 'react';

const EMPTY = { family: null, loading: true, error: null };
let state = EMPTY;
let started = false;
const listeners = new Set();

function set(next) {
  state = next;
  for (const listener of listeners) listener();
}

async function load() {
  try {
    const res = await fetch('/api/families/me');
    const body = await res.json().catch(() => null);
    // An API from before families existed has no such route. It serves the demo family only.
    if (res.status === 404) return set({ family: { id: 'demo', demo: true, signing: 'server', parent: null, jar: null }, loading: false, error: null });
    if (!res.ok || !body) throw new Error(body?.error ?? `HTTP ${res.status}`);
    set({ family: { ...body, signing: body.signing === 'wallet' ? 'wallet' : 'server' }, loading: false, error: null });
  } catch (error) {
    started = false; // the next screen to ask tries again
    set({ family: null, loading: false, error });
  }
}

function subscribe(listener) {
  listeners.add(listener);
  if (!started) {
    started = true;
    load();
  }
  return () => listeners.delete(listener);
}

/**
 * { family, loading, error, wallet } where `family` is { id, demo, signing, parent: { address, url }, jar: { address, url } }
 * and `wallet` is true when the parent's own wallet signs.
 */
export function useFamily() {
  const now = useSyncExternalStore(subscribe, () => state, () => EMPTY);
  return { ...now, wallet: now.family?.signing === 'wallet' };
}

/** How a response that carries `devSigner` (and, from newer APIs, `signing`) says transactions are signed. */
export const signingOf = (data) => (data?.signing === 'wallet' ? 'wallet' : 'server');

/**
 * Whether the parent can make changes from this page, and how:
 * 'server' the server signs (demo), 'wallet' the parent's wallet will ask, 'none' nothing can sign here.
 */
export const signerOf = (data) => (signingOf(data) === 'wallet' ? 'wallet' : data?.devSigner ? 'server' : 'none');

export const WALLET_WILL_ASK = 'Your wallet will ask you to approve this.';

/** Errors the API answers with when the parent's wallet did not sign, in the parent's words. Null for anything else. */
export function walletOutcome(message) {
  const text = String(message ?? '');
  if (text.startsWith('wallet_declined')) return 'you declined it in your wallet, so nothing was sent';
  if (text.startsWith('wallet_not_answered')) return 'it was not approved in your wallet in time, so nothing was sent. Keep this page open and watch for the wallet’s prompt';
  return null;
}
