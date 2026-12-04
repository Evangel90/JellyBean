// Asks the JellyBean API to buy an item with a child's agent, and waits for the shop's answer.
// A purchase takes about half a minute on testnet, so the API hands back a ticket and we ask again
// until it is settled, rather than holding one long request open.

const POLL_MS = 2500;
const GIVE_UP_MS = 4 * 60_000;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** An error from before any payment was attempted carries `code` (the API's error word). */
function refused(code, status) {
  return Object.assign(new Error(code ?? `HTTP ${status}`), { code: code ?? null, status });
}

/**
 * Resolves with { outcome: 'bought', transaction, explorerUrl, item, balanceMicroCcd }
 * or { outcome: 'refused', reason, detail, auditTransaction, auditUrl, item }.
 * Rejects with an Error; `error.unsure` is true when a payment may have gone out anyway.
 * `shop` is 'outside' (the default) or 'family'. `chain` is 'concordium' (the default) or 'ethereum':
 * the outside shop also takes test USDC on Ethereum, and then the answer carries `chainName`, `paidUsdc`
 * and, for a sale, `auditUrl` (the record on Concordium) beside `explorerUrl` (the payment on Ethereum).
 */
export async function buyWithAgent(tokenId, itemId, shop, chain) {
  let res;
  try {
    res = await fetch(`/api/agents/${encodeURIComponent(tokenId)}/buy`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', prefer: 'respond-async' },
      body: JSON.stringify({ itemId, ...(shop && shop !== 'outside' ? { shop } : {}), ...(chain === 'ethereum' ? { chain } : {}) }),
    });
  } catch {
    throw Object.assign(new Error('The request could not be sent'), { unsure: false });
  }
  const first = await res.json().catch(() => null);
  if (res.status === 404 && !first?.error) throw Object.assign(new Error('Buying is not switched on for this server yet'), { unsure: false });
  if (res.status !== 202) return settle(res.status, first);

  const started = Date.now();
  let misses = 0;
  while (Date.now() - started < GIVE_UP_MS) {
    await wait(POLL_MS);
    let body = null;
    let status = 0;
    try {
      const poll = await fetch(`/api/agents/${encodeURIComponent(tokenId)}/purchases/${encodeURIComponent(first.purchaseId)}`);
      status = poll.status;
      body = await poll.json().catch(() => null);
    } catch {
      // A dropped connection while waiting; the purchase carries on without us.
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
  throw Object.assign(new Error('We lost track of this purchase'), { unsure: true });
}

function settle(status, body) {
  if (status >= 200 && status < 300 && (body?.outcome === 'bought' || body?.outcome === 'refused')) return body;
  // 4xx answers are decided before any payment is built. A 5xx can come from the middle of one.
  const error = status >= 400 && status < 500 ? refused(body?.error, status) : new Error(body?.error ?? `HTTP ${status}`);
  error.unsure = !(status >= 400 && status < 500);
  throw error;
}
