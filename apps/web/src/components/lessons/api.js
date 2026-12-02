// Talking to the lessons API: sending a child's answers and waiting for the reward, and the parent's settings.
// A reward is a real transaction and takes 10 to 35 seconds on testnet, so a full score gets a ticket
// and we ask again until the payment is settled.

const POLL_MS = 2500;
const GIVE_UP_MS = 4 * 60_000;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Colours for a lesson's icon tile, by the tone the API sends. All of them follow the theme. */
export const TONES = {
  brand: { background: 'var(--brand-soft)', color: 'var(--brand-ink)' },
  accent: { background: 'var(--accent-soft)', color: 'var(--accent-ink)' },
  pos: { background: 'var(--pos-soft)', color: 'var(--pos)' },
  info: { background: 'var(--info-soft)', color: 'var(--info)' },
  warn: { background: 'var(--warn-soft)', color: 'var(--warn)' },
};
export const toneOf = (tone) => TONES[tone] ?? TONES.brand;

const OUTCOMES = ['try_again', 'paid', 'already_done', 'daily_cap'];

function settle(status, body) {
  if (status >= 200 && status < 300 && OUTCOMES.includes(body?.outcome)) return body;
  const error = new Error(body?.error ?? `HTTP ${status}`);
  error.code = body?.error ?? null;
  // A 4xx is decided before any payment is built. A 5xx can come from the middle of one.
  error.unsure = !(status >= 400 && status < 500);
  throw error;
}

/**
 * Sends one option index per question. Resolves with one of:
 *   { outcome: 'try_again', correct, total, wrong: [{ question, explanation }] }
 *   { outcome: 'paid', rewardMicroCcd, transaction, explorerUrl, balanceBeforeMicroCcd, balanceMicroCcd }
 *   { outcome: 'already_done', rewardMicroCcd, transaction, explorerUrl }
 *   { outcome: 'daily_cap', rewardMicroCcd, earnedTodayMicroCcd, dailyCapMicroCcd }
 * Rejects with an Error carrying `code` (the API's error word) and `unsure` (a payment may have gone out).
 */
export async function completeLesson(tokenId, lessonId, answers) {
  const base = `/api/agents/${encodeURIComponent(tokenId)}/lessons/${encodeURIComponent(lessonId)}`;
  let res;
  try {
    res = await fetch(`${base}/complete`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ answers }) });
  } catch {
    throw Object.assign(new Error('The request could not be sent'), { unsure: false });
  }
  const first = await res.json().catch(() => null);
  if (res.status === 404 && !first?.error) throw Object.assign(new Error('Lessons are not switched on for this server yet'), { code: 'not_available', unsure: false });
  if (res.status !== 202) return settle(res.status, first);

  const started = Date.now();
  let misses = 0;
  while (Date.now() - started < GIVE_UP_MS) {
    await wait(POLL_MS);
    let body = null;
    let status = 0;
    try {
      const poll = await fetch(`${base}/completions/${encodeURIComponent(first.id)}`);
      status = poll.status;
      body = await poll.json().catch(() => null);
    } catch {
      // A dropped connection while waiting; the payment carries on without us.
    }
    if (status === 200 && body?.status === 'done') return settle(body.httpStatus, body.result);
    if (status === 200 && body?.status === 'pending') {
      misses = 0;
      continue;
    }
    // The ticket is gone (the API restarted) or we cannot reach it. Allow a few misses, then stop.
    misses += 1;
    if (status === 404 || misses >= 6) break;
  }
  throw Object.assign(new Error('We lost track of this reward'), { unsure: true });
}

/** The parent changes a lesson's reward or switches it on or off. */
export async function updateLesson(lessonId, changes) {
  const res = await fetch(`/api/lessons/${encodeURIComponent(lessonId)}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(changes) });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new Error(body?.error ?? `HTTP ${res.status}`), { code: body?.error ?? null });
  return body;
}

/** "0.5" or "0,50" -> microCCD as a string of digits, or null when it is not an amount. */
export function toMicro(text) {
  const clean = String(text).trim().replace(',', '.');
  if (!/^\d{1,3}(\.\d{0,6})?$/.test(clean)) return null;
  const [whole, part = ''] = clean.split('.');
  return (BigInt(whole) * 1_000_000n + BigInt(part.padEnd(6, '0'))).toString();
}
