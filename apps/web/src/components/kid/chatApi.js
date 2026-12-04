// Sends one turn of the child's conversation to the API and waits for the agent's answer.
// Most turns answer at once. One that buys something takes about half a minute, so the API hands
// back a ticket and we ask again until it is done.

const POLL_MS = 2000;
const GIVE_UP_MS = 5 * 60_000;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const problem = (code, extra = {}) => Object.assign(new Error(code), { code, ...extra });

/**
 * Resolves with { reply, cards, mode }. Rejects with an Error whose `code` is one of:
 * 'off' (this server has no conversation route), 'busy', 'too_long', 'lost', 'failed'.
 */
export async function sendChat(tokenId, messages) {
  const url = `/api/agents/${encodeURIComponent(tokenId)}/chat`;
  let res;
  try {
    res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages }) });
  } catch {
    throw problem('failed');
  }
  const first = await res.json().catch(() => null);
  if (res.status === 200 && typeof first?.reply === 'string') return answer(first);
  if ((res.status === 404 && !first?.error) || first?.error === 'agent_keys_not_held_here') throw problem('off');
  if (res.status === 429) throw problem('busy');
  if (first?.error === 'message_too_long') throw problem('too_long');
  if (res.status !== 202 || !first?.id) throw problem('failed');

  const started = Date.now();
  let misses = 0;
  while (Date.now() - started < GIVE_UP_MS) {
    await wait(POLL_MS);
    let status = 0;
    let body = null;
    try {
      const poll = await fetch(`${url}/${encodeURIComponent(first.id)}`);
      status = poll.status;
      body = await poll.json().catch(() => null);
    } catch {
      // A dropped connection while waiting; the turn carries on without us.
    }
    if (status === 200 && body?.status === 'done' && typeof body.reply === 'string') return answer(body);
    if (status === 200 && body?.status === 'failed') throw problem('failed');
    if (status === 200 && body?.status === 'pending') {
      misses = 0;
      continue;
    }
    misses += 1;
    if (status === 404 || misses >= 6) break;
  }
  // The ticket is gone. A purchase may have been part of this turn, so nobody should assume it failed.
  throw problem('lost');
}

const answer = (body) => ({ reply: body.reply, cards: Array.isArray(body.cards) ? body.cards : [], mode: body.mode === 'claude' || body.mode === 'gemini' ? body.mode : 'simple' });
