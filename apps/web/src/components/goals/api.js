'use client';
// Calls to the goals API. Anything that sends a transaction answers 202 with a ticket; this waits for the result.

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function failure(json, status, extra = {}) {
  return Object.assign(new Error(json?.message ?? json?.error ?? `HTTP ${status}`), { code: json?.error ?? 'failed', status, data: json, ...extra });
}

/**
 * POSTs a goal action and returns its result once the transaction is final (10 to 40 seconds on testnet).
 * A thrown error has `code` (the API's error code), `message` (plain words) and `unsure: true` when
 * it is not known whether the money moved.
 */
export async function goalAction(path, body) {
  const res = await fetch(`/api${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}) });
  const json = await res.json().catch(() => null);
  if (res.status !== 202) {
    if (!res.ok) throw failure(json, res.status);
    return json;
  }
  let misses = 0;
  for (let i = 0; i < 90; i++) {
    await wait(2500);
    let job;
    try {
      const poll = await fetch(`/api/goals/jobs/${json.id}`);
      if (poll.status === 404) break;
      job = await poll.json();
    } catch {
      if (++misses > 6) break;
      continue;
    }
    if (job.status !== 'done') continue;
    // 4xx: refused before anything was sent. 5xx: something failed on the way, so the outcome is not certain.
    if (job.httpStatus >= 400) throw failure(job.result, job.httpStatus, { unsure: job.httpStatus >= 500 });
    return job.result;
  }
  throw failure({ error: 'no_answer', message: 'No answer came back in time.' }, 504, { unsure: true });
}

/** "1.5" -> "1500000" (microCCD). Returns null for anything that is not a positive amount with up to 6 decimals. */
export function toMicro(text) {
  const clean = String(text ?? '').trim().replace(',', '.');
  if (!/^\d{1,9}(\.\d{1,6})?$/.test(clean)) return null;
  const [whole, part = ''] = clean.split('.');
  const micro = BigInt(whole) * 1_000_000n + BigInt(part.padEnd(6, '0'));
  return micro > 0n ? micro.toString() : null;
}

/** How far along a goal is, as a whole percentage from 0 to 100. */
export function percent(goal) {
  const target = BigInt(goal.targetMicroCcd);
  if (target <= 0n) return 0;
  const pct = Number((BigInt(goal.savedMicroCcd) * 100n) / target);
  return Math.max(0, Math.min(100, pct));
}

export const remaining = (goal) => {
  const left = BigInt(goal.targetMicroCcd) - BigInt(goal.savedMicroCcd);
  return left > 0n ? left : 0n;
};
