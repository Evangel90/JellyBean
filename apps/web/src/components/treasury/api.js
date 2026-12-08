'use client';
// Calls and wording shared by the family jar screen and the agent page.
import { walletOutcome } from '@/lib/familyme';

async function send(method, path, body) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new Error(json?.error ?? `HTTP ${res.status}`), { status: res.status, body: json });
  return json;
}

export const getApi = (path) => send('GET', path);
export const putApi = (path, body) => send('PUT', path, body);
export const postApi = (path, body) => send('POST', path, body);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Starts a slow action (the API answers 202 with an id) and asks for its state until it is no longer
 * pending. `onUpdate` gets every state on the way, so the page can show progress.
 */
export async function runJob(startPath, statusPath, onUpdate) {
  const started = await send('POST', startPath, {});
  const deadline = Date.now() + 5 * 60_000;
  let misses = 0;
  while (Date.now() < deadline) {
    await sleep(2000);
    try {
      const state = await getApi(statusPath(started.id));
      misses = 0;
      onUpdate?.(state);
      if (state.status !== 'pending') return state;
    } catch (err) {
      // One dropped poll is not a failure; the action carries on at the API either way.
      if (err.status === 404 || ++misses > 5) throw err;
    }
  }
  throw new Error('It is taking longer than five minutes. Reload the page to see where it got to');
}

/** "5", "5.25" or "5,25" -> microCCD as a string, or null if it is not an amount. */
export function toMicro(text) {
  const match = String(text).trim().match(/^(\d{1,7})(?:[.,](\d{1,6}))?$/);
  return match ? (BigInt(match[1]) * 1_000_000n + BigInt((match[2] ?? '').padEnd(6, '0') || '0')).toString() : null;
}

/** Largest weekly allowance the API accepts: 100 CCD. */
export const MAX_WEEKLY_MICRO = 100_000_000n;

/** "Mon 7 Dec, 08:00" in the reader's own time zone. */
export const payoutDay = (iso) =>
  new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export const payoutDayLong = (iso) => new Date(iso).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
export const payoutHour = (iso) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

// Why a payout run left an agent out, in the parent's words.
const SKIPPED = {
  already_paid: 'already paid this week',
  paused: 'paused, so the allowance is held until you resume',
  revoked: 'revoked, never paid',
  not_your_agent: 'not owned by your account',
  agent_has_no_wallet: 'no linked wallet to pay into',
  treasury_too_low: 'the family jar does not hold enough',
  payment_in_flight: 'an earlier attempt may still be on its way; try again in a few minutes',
  could_not_confirm_last_attempt: 'an earlier attempt could not be checked; try again shortly',
};

export const payoutReason = (result) => SKIPPED[result.reason] ?? result.detail ?? result.reason ?? '';

// Error codes the allowance and revoke routes answer with.
const ERRORS = {
  sign_in_your_wallet: 'this needs your own wallet to sign. Sign in with your wallet to make changes',
  amount_out_of_range: 'the most a weekly allowance can be is 100 CCD',
  invalid_request: 'that amount could not be read',
  not_your_agent: 'this agent is not owned by your account',
  agent_revoked: 'this agent has been revoked',
  already_revoked: 'this agent is already revoked',
  not_found: 'there is no such agent',
};

export const errorText = (err) => ERRORS[err?.message] ?? walletOutcome(err?.message) ?? err?.message ?? 'something went wrong';
