'use client';
// Live data for the wired screens: API access and the wording that turns chain records into rows.
import { useCallback, useEffect, useState } from 'react';

/** Loads JSON from the JellyBean API (proxied under /api). */
export function useApi(path) {
  const [state, setState] = useState({ data: null, error: null, loading: Boolean(path) });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!path) return undefined;
    let live = true;
    setState((s) => ({ ...s, loading: true }));
    fetch(`/api${path}`)
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!res.ok) throw Object.assign(new Error(body?.error ?? `HTTP ${res.status}`), { status: res.status });
        return body;
      })
      .then((data) => live && setState({ data, error: null, loading: false }))
      // Keep showing what we had if a refresh fails.
      .catch((error) => live && setState((s) => ({ data: s.data, error, loading: false })));
    return () => {
      live = false;
    };
  }, [path, tick]);
  const reload = useCallback(() => setTick((n) => n + 1), []);
  return { ...state, reload };
}

export async function postApi(path, body) {
  const res = await fetch(`/api${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.error ?? `HTTP ${res.status}`);
  return json;
}

/** microCCD (string or bigint) -> "1.50". The sign is dropped; callers add their own. */
export function ccd(micro) {
  if (micro == null) return '—';
  const n = BigInt(micro);
  const abs = n < 0n ? -n : n;
  const cents = (abs + 5000n) / 10000n;
  return `${(cents / 100n).toLocaleString('en-US')}.${String(cents % 100n).padStart(2, '0')}`;
}

export const shortHash = (hash) => (hash && hash.length > 12 ? `${hash.slice(0, 4)}…${hash.slice(-4)}` : hash ?? '');
export const shortBadge = (badge) => (badge && badge.length > 12 ? `${badge.slice(0, 6)}…${badge.slice(-4)}` : badge ?? '');
export const band = (value) => (value ? value.replace('-', '–') : 'not set');

export function clock(iso) {
  const date = new Date(iso);
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  if (date.toDateString() === new Date().toDateString()) return time;
  return `${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} ${time}`;
}

export const fullTime = (iso) =>
  new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' });

// Reason codes a shop's guard records on chain -> the words a parent reads.
const REFUSALS = {
  age_gate: { short: 'age limit', rule: 'Age band', why: (a) => `This item has a minimum age above ${a.agent}’s band (${band(a.ageBand)}).` },
  over_cap: { short: 'over the limit', rule: 'Limit per purchase', why: (a) => `The price was above ${a.agent}’s limit of ${ccd(a.cap)} CCD per purchase.` },
  paused: { short: 'agent paused', rule: 'Status', why: (a) => `${a.agent} was paused, so every shop says no until it’s resumed.` },
  revoked: { short: 'agent revoked', rule: 'Status', why: (a) => `${a.agent} has been revoked and can no longer pay.` },
  no_adult_proof: { short: 'no verified adult', rule: 'Verified adult', why: () => 'The shop needs a verified adult behind the agent, and none is recorded yet.' },
  wrong_wallet: { short: 'wrong wallet', rule: 'Registered wallet', why: (a) => `The payment did not come from ${a.agent}’s registered wallet.` },
  bad_memo: { short: 'unclear payment note', rule: 'Payment record', why: () => 'The payment did not say what it was for, so the shop would not take it.' },
  payment_invalid: { short: 'payment not valid', rule: 'Payment', why: () => 'The payment could not be verified. Nothing was charged.' },
  settlement_failed: { short: 'payment failed', rule: 'Payment', why: () => 'The payment could not be completed. Nothing was charged.' },
};

const KIND = {
  buy: { t: 'purchase', ico: 'out', icon: 'i-bag', rule: 'All passed' },
  earn: { t: 'reward', ico: 'in', icon: 'i-gift', rule: 'Lesson finished' },
  allowance: { t: 'allowance', ico: 'in', icon: 'i-calendar', rule: 'Weekly allowance' },
  goal: { t: 'goal', ico: 'goal', icon: 'i-target', rule: 'Shared goal' },
  refused: { t: 'refused', ico: 'no', icon: 'i-x', rule: 'Rule' },
};

/**
 * One chain record -> the fields the timeline rows and detail panel show.
 * `agent` is the parent's view of the agent the record belongs to.
 */
export function toRow(event, agent) {
  const kind = KIND[event.type] ?? KIND.buy;
  const names = { agent: agent?.profile?.agent ?? 'The agent', ageBand: agent?.ageBand, cap: agent?.maxPerPurchaseMicroCcd };
  const item = event.itemName ?? event.itemId ?? '';
  const refusal = event.type === 'refused' ? REFUSALS[event.reason] ?? { short: event.reason ?? 'refused', rule: 'Rule', why: () => 'The shop refused this purchase.' } : null;
  const what =
    event.type === 'buy' ? `Bought · ${item}`
    : event.type === 'refused' ? `Refused · ${item}`
    : event.type === 'earn' ? `Lesson reward${item ? ` · ${item}` : ''}`
    : event.type === 'goal' ? `Added to goal${item ? ` · ${item}` : ''}`
    : event.reason === 'topup' ? 'Top-up from the family jar'
    : event.reason === 'returned' ? 'Balance returned to the family jar'
    : 'Allowance received';
  const micro = BigInt(event.amountMicroCcd ?? '0');
  // A purchase paid on another chain (USDC on Ethereum): the Concordium record carries no CCD, it points to the payment.
  const ext = event.type === 'buy' && event.external ? event.external : null;
  const amt = ext ? (ext.paidUsdc ? `−${ext.paidUsdc}` : '') : event.type === 'refused' ? '' : micro < 0n ? `−${ccd(micro)}` : event.type === 'goal' ? ccd(micro) : `+${ccd(micro)}`;
  const cur = ext ? 'USDC' : 'CCD';
  const who = agent?.profile ? `${agent.profile.child} · ${agent.profile.agent}` : `Agent #${event.tokenId ?? ''}`;
  const where = ext ? ext.chainName : event.shop ?? (event.type === 'earn' ? 'Lessons' : '');
  return {
    id: event.transaction,
    k: agent?.tokenId ?? event.tokenId,
    t: kind.t,
    ico: kind.ico,
    icon: kind.icon,
    what,
    reason: refusal ? `— ${refusal.short}` : '',
    why: refusal ? refusal.why(names) : '',
    rule: refusal ? refusal.rule : event.reason === 'topup' ? 'Top-up' : kind.rule,
    who,
    where: where || 'Not recorded',
    meta: [where, clock(event.time)].filter(Boolean).join(' · '),
    metaWho: [who, where, clock(event.time)].filter(Boolean).join(' · '),
    time: clock(event.time),
    full: fullTime(event.time),
    amt,
    hasAmt: amt !== '',
    amtText: amt === '' ? 'Not recorded' : `${amt} ${cur}`,
    cur,
    amtCls: ext || micro < 0n ? 'neg' : event.type === 'goal' ? '' : 'pos',
    // The payment itself, when it was made on another chain.
    ext: ext ? { chainName: ext.chainName, url: ext.explorerUrl, tx: shortHash(ext.transaction) } : null,
    tx: shortHash(event.transaction),
    txUrl: event.explorerUrl,
    isRefused: Boolean(refusal),
    childName: agent?.profile?.child ?? 'your child',
    agentName: names.agent,
  };
}
