'use client';
// For a family that signs with its own wallet. When a page starts something the parent must sign
// (register an agent, change a rule, pause), the API parks the transaction in GET /wallet/pending and
// waits. This component, mounted once in ParentShell, notices it, asks the wallet to sign and send it,
// and tells the API the transaction hash (or that the parent said no). The API then checks on chain
// that it is the call it asked for. See docs/FAMILIES.md, "How a parent's wallet signs".
//
// The rules it keeps:
//  - one request at a time, in the order they were asked;
//  - a request is handed to the wallet at most once, even across page changes, reloads and tabs;
//  - nothing is sent unless the wallet is on Testnet and on the account this family signed in with.
import { useEffect, useSyncExternalStore } from 'react';
import { useFamily } from '@/lib/familyme';
import { shortHash } from '@/lib/live';
import { WalletError, asWalletError, checkWallet, sendCall } from '@/lib/wallet';

const POLL_MS = 1500;
const SHOW_OUTCOME_MS = 6000;

// ---- what the panel shows: null, or { id, label, phase, text } ----
// phase: 'asking' (the wallet has it) | 'waiting' (sent, the chain is confirming) | 'blocked' (the wallet
// is not ready; nothing sent yet) | 'sent' | 'declined' | 'failed'
let panel = null;
const listeners = new Set();
let clearTimer = null;
function show(next, thenClear = false) {
  clearTimeout(clearTimer);
  panel = next;
  for (const listener of listeners) listener();
  if (thenClear) clearTimer = setTimeout(() => show(null), SHOW_OUTCOME_MS);
}

// ---- which requests have already gone to the wallet ----
// Kept in memory and in localStorage, so a second tab or a reload does not ask twice. If the page is
// closed while the wallet has a request, that request is not asked again: it times out at the API and
// the parent presses the button again. Asking twice could send the same transaction twice.
const KEY = 'jb-wallet-handled';
const REMEMBER_MS = 15 * 60_000;
const handled = new Map();
function readHandled() {
  try {
    for (const [id, at] of Object.entries(JSON.parse(window.localStorage.getItem(KEY) ?? '{}'))) if (!handled.has(id)) handled.set(id, Number(at));
  } catch {
    // No storage (private mode): this tab's memory is all there is.
  }
  for (const [id, at] of handled) if (Date.now() - at > REMEMBER_MS) handled.delete(id);
}
function markHandled(id) {
  handled.set(id, Date.now());
  try {
    window.localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(handled)));
  } catch {
    // See above.
  }
}

async function answer(id, body) {
  const res = await fetch(`/api/wallet/pending/${encodeURIComponent(id)}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const result = await res.json().catch(() => null);
  return { status: res.status, ...(result ?? {}) };
}

/** One request, start to finish. `account` is the family's parent address. */
async function handle(entry, account) {
  const base = { id: entry.id, label: entry.label };
  // Checked before anything is marked or sent, so the parent can fix the wallet and it carries on.
  try {
    await checkWallet(account);
  } catch (err) {
    return show({ ...base, phase: 'blocked', text: asWalletError(err).message });
  }
  markHandled(entry.id);
  show({ ...base, phase: 'asking' });
  let transaction;
  try {
    transaction = await sendCall(account, entry.call);
  } catch (err) {
    const problem = asWalletError(err);
    // Tell the API, so the page that is waiting stops waiting.
    await answer(entry.id, { rejected: true }).catch(() => null);
    return show({ ...base, phase: problem.code === 'rejected' ? 'declined' : 'failed', text: problem.message }, true);
  }
  show({ ...base, phase: 'waiting', transaction });
  try {
    // The API answers once the chain has finalized the transaction and it has checked it.
    const result = await answer(entry.id, { transaction });
    if (result.ok) return show({ ...base, phase: 'sent', transaction }, true);
    return show({ ...base, phase: 'failed', transaction, text: result.status === 404 ? 'It was sent, but the request had already timed out here. Check the page before trying again.' : `The chain did not accept it: ${result.error ?? `HTTP ${result.status}`}` }, true);
  } catch {
    return show({ ...base, phase: 'failed', transaction, text: 'It was sent, but this page could not tell the server. Check the page before trying again.' }, true);
  }
}

/** Runs `work` only if no other tab is in the middle of a request. */
async function alone(work) {
  if (typeof navigator === 'undefined' || !navigator.locks?.request) return work();
  return navigator.locks.request('jb-wallet-signer', { ifAvailable: true }, (lock) => (lock ? work() : undefined));
}

// ---- the loop: one for the whole page, however many times the component mounts ----
let mounted = 0;
let running = false;
let account = null;

async function tick() {
  let pending;
  try {
    const res = await fetch('/api/wallet/pending');
    if (!res.ok) return;
    pending = (await res.json())?.pending ?? [];
  } catch {
    return; // a dropped poll is not a failure
  }
  readHandled();
  // A request we were blocked on has gone (answered elsewhere, or timed out): stop showing it.
  if (panel?.phase === 'blocked' && !pending.some((entry) => entry.id === panel.id)) show(null);
  const next = pending.find((entry) => !handled.has(entry.id));
  if (!next) return;
  await alone(async () => {
    readHandled();
    if (!handled.has(next.id)) await handle(next, account);
  });
}

async function loop() {
  if (running) return;
  running = true;
  while (mounted > 0) {
    await tick();
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
  running = false;
}

/** The parent gives up on a request the wallet was not ready for. */
async function cancel(entry) {
  markHandled(entry.id);
  await answer(entry.id, { rejected: true }).catch(() => null);
  show({ id: entry.id, label: entry.label, phase: 'declined', text: 'Cancelled. Nothing was sent.' }, true);
}

const TITLE = {
  asking: 'Approve in your wallet',
  waiting: 'Sent. Waiting for the chain',
  blocked: 'Your wallet is not ready',
  sent: 'Done',
  declined: 'Declined',
  failed: 'Not completed',
};
const TONE = { asking: 'info', waiting: 'info', blocked: 'warn', sent: 'pos', declined: 'warn', failed: 'neg' };
const ICON = { asking: 'i-wallet', waiting: 'i-clock', blocked: 'i-alert', sent: 'i-check', declined: 'i-x', failed: 'i-alert' };

export function WalletSigner() {
  const { family, wallet } = useFamily();
  const address = wallet ? family?.parent?.address ?? family?.id : null;
  const now = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => panel,
    () => null,
  );

  useEffect(() => {
    if (!address) return undefined;
    account = address;
    mounted += 1;
    loop();
    return () => {
      mounted -= 1;
    };
  }, [address]);

  if (!address || !now) return null;
  const detail =
    now.phase === 'asking' ? 'Open the Concordium Wallet extension to approve or decline. The fee is paid from your account.'
    : now.phase === 'waiting' ? 'This takes 10 to 35 seconds on testnet.'
    : now.phase === 'blocked' ? `${now.text} This carries on by itself once the wallet is ready.`
    : now.phase === 'sent' ? 'The transaction is final.'
    : now.text;
  return (
    <div className={`wallet-panel banner ${TONE[now.phase]}`} role={now.phase === 'failed' ? 'alert' : 'status'} aria-live="polite">
      <span className={`ic ${ICON[now.phase]}`} aria-hidden="true"></span>
      <div className="col" style={{ gap: 4 }}>
        <strong>{TITLE[now.phase]}: {now.label}</strong>
        <span>{detail}</span>
        {now.transaction ? <span className="t-mono t-xs">Transaction {shortHash(now.transaction)}</span> : null}
        {now.phase === 'blocked' ? (
          <div><button type="button" className="btn btn-secondary btn-sm" onClick={() => cancel(now)}>Cancel this request</button></div>
        ) : null}
      </div>
      {now.phase === 'asking' || now.phase === 'waiting' || now.phase === 'blocked' ? null : (
        <button type="button" className="btn btn-ghost btn-icon btn-sm" aria-label="Dismiss" onClick={() => show(null)} style={{ marginLeft: 'auto', flex: 'none' }}>
          <span className="ic i-x sm" aria-hidden="true"></span>
        </button>
      )}
    </div>
  );
}

// Re-exported for screens that want to say the same words about a wallet problem.
export { WalletError };
