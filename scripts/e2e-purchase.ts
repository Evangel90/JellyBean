// End-to-end over HTTP: the API (facilitator + audit) and the outside merchant run as servers,
// and the child agent tries to buy things. Uses the agent registered by spike2-registry.ts.
import fs from 'node:fs';
import path from 'node:path';
import {
  RULE_KEYS,
  SECRETS_DIR,
  account,
  agentTimeline,
  buyItem,
  client,
  createMemoPayment,
  explorerTx,
  registry,
  setRule,
  signRefusal,
} from '@jellybean/concordium';
import { createApi } from '../apps/api/src/server.ts';
import { createMerchant } from '../apps/merchant-outside/src/server.ts';

const { tokenId } = JSON.parse(fs.readFileSync(path.join(SECRETS_DIR, 'spike-agent.json'), 'utf8')) as { tokenId: string };
const parent = account('parent');
const agent = account('agent1');
const merchant = account('merchantOutside');
const badge = (await registry<any>('agent_of', { token_id: tokenId })).token_address as string;

// Own ports, so this can run next to the dev servers on 4020 and 4021.
const apiPort = Number(process.env.E2E_API_PORT ?? 4320);
const shopPort = Number(process.env.E2E_SHOP_PORT ?? 4321);
const facilitatorUrl = `http://localhost:${apiPort}/facilitator`;
const shopUrl = `http://localhost:${shopPort}`;
const api = createApi().listen(apiPort);
// The merchant signs its refusal reports with its own account key.
const shop = createMerchant({ payTo: merchant.address, facilitatorUrl, signer: merchant }).listen(shopPort);
const balance = async () => (await client.getAccountInfo(agent.accountAddress)).accountAmount.microCcdAmount;

let failures = 0;
const refusalRecords: { transaction: string; reason: string; itemId: string }[] = [];
function check(ok: boolean, label: string, detail = '') {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `\n      ${detail}` : ''}`);
}
const postJson = async (url: string, body: unknown) => {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return { status: res.status, body: (await res.json()) as any };
};

async function attempt(label: string, itemId: string, expected: string) {
  const before = await balance();
  const result = await buyItem({ url: `${shopUrl}/items/${itemId}`, agent, badge, tokenId });
  const got = result.outcome === 'refused' ? `refused:${result.reason}` : result.outcome;
  const tx = result.outcome === 'bought' ? result.transaction : result.outcome === 'refused' ? result.auditTransaction : undefined;
  // A refusal of an identified agent must come back with its on-chain record.
  const ok = got === expected && (result.outcome !== 'refused' || Boolean(result.auditTransaction));
  if (!ok) failures++;
  if (result.outcome === 'refused' && result.auditTransaction) refusalRecords.push({ transaction: result.auditTransaction, reason: result.reason, itemId });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}\n      expected ${expected}, got ${got}; agent balance ${before} -> ${await balance()}`);
  if (tx) console.log(`      ${explorerTx(tx)}`);
  if (result.outcome === 'error') console.log('      ', JSON.stringify(result.body));
}

try {
  console.log(`Agent ${tokenId}, badge ${badge}, balance ${await balance()} microCCD\n`);
  await attempt('buys a book within its rules', 'book-001', 'bought');
  await attempt('is refused a 13+ game', 'game-13', 'refused:age_gate');
  await attempt('is refused an item above its cap', 'console-001', 'refused:over_cap');

  const noBadge = await fetch(`${shopUrl}/items/book-001`);
  const noBadgeBody = (await noBadge.json()) as any;
  const noBadgeOk = noBadge.status === 403 && noBadgeBody.reason === 'no_badge';
  if (!noBadgeOk) failures++;
  console.log(`${noBadgeOk ? 'PASS' : 'FAIL'}  a buyer with no badge is refused (${noBadge.status} ${noBadgeBody.reason})`);

  // Refusal reports must be signed by the merchant's account key. None of these writes a record.
  console.log('\nRefusal reports…');
  const report = { tokenId, itemId: 'game-13', reason: 'age_gate' };
  const unsigned = await postJson(`${facilitatorUrl}/audit/refusal`, report);
  check(unsigned.status === 400, 'an unsigned refusal report is rejected', `${unsigned.status} ${JSON.stringify(unsigned.body)}`);
  const forged = await postJson(`${facilitatorUrl}/audit/refusal`, { ...signRefusal(agent, report), merchant: merchant.address });
  check(forged.status === 401 && forged.body.error === 'bad_signature', 'a report signed by a key that is not the merchant\'s is rejected', `${forged.status} ${JSON.stringify(forged.body)}`);
  const tampered = await postJson(`${facilitatorUrl}/audit/refusal`, { ...signRefusal(merchant, report), reason: 'paused' });
  check(tampered.status === 401 && tampered.body.error === 'bad_signature', 'a report changed after signing is rejected', `${tampered.status} ${JSON.stringify(tampered.body)}`);
  const stale = await postJson(`${facilitatorUrl}/audit/refusal`, signRefusal(merchant, report, Math.floor(Date.now() / 1000) - 301));
  check(stale.status === 401 && stale.body.error === 'stale_refusal', 'a report older than 5 minutes is rejected', `${stale.status} ${JSON.stringify(stale.body)}`);

  // The race: the agent gets its 402 while allowed, the parent pauses, then the payment arrives at the
  // facilitator. Settle must read the pause itself and refuse to sponsor.
  const offer = (await (await fetch(`${shopUrl}/items/book-001`, { headers: { 'x-agent-badge': badge } })).json()) as any;
  const requirements = offer.accepts?.[0];

  console.log('\nParent pauses the agent…');
  await setRule(parent, tokenId, RULE_KEYS.paused, '1');
  if (requirements) {
    const before = await balance();
    const payment = await createMemoPayment(agent, requirements, { v: 1, t: 'buy', a: tokenId, i: 'book-001' });
    const settled = await postJson(`${facilitatorUrl}/settle`, { paymentPayload: payment, paymentRequirements: requirements });
    check(
      settled.body.success === false && settled.body.errorReason === 'agent_paused' && (await balance()) === before,
      'a payment that was offered before the pause is not settled after it',
      JSON.stringify(settled.body),
    );
  } else {
    check(false, 'a payment that was offered before the pause is not settled after it', `no 402 offer: ${JSON.stringify(offer)}`);
  }
  await attempt('is refused while paused', 'book-001', 'refused:paused');
  console.log('\nParent unpauses the agent…');
  await setRule(parent, tokenId, RULE_KEYS.paused, '0');
  await attempt('buys again after unpausing', 'book-001', 'bought');

  // The parent's timeline is read from the agent's own account. The indexer can lag a few seconds.
  console.log('\nTimeline…');
  let missing = refusalRecords;
  for (let i = 0; i < 6 && missing.length; i++) {
    if (i) await new Promise((resolve) => setTimeout(resolve, 5000));
    const events = await agentTimeline({ tokenId, agentAddress: agent.address, auditAddress: account('sponsor').address });
    missing = refusalRecords.filter(
      (r) => !events.some((e) => e.transaction === r.transaction && e.type === 'refused' && e.reason === r.reason && e.itemId === r.itemId && e.amountMicroCcd === '0' && e.counterparty === merchant.address),
    );
  }
  check(
    refusalRecords.length === 3 && missing.length === 0,
    `the ${refusalRecords.length} refusals are in the agent's own account history, naming the merchant`,
    missing.length ? `missing: ${missing.map((r) => r.transaction).join(', ')}` : '',
  );
} finally {
  api.close();
  shop.close();
}
// ---- Adult proof (added at the end; nothing above is changed) ----
// A shop that sets requireAdultProof follows the agent's jb.adultProof rule to a transaction on chain and
// accepts it only if a trusted verifier sent it and it names the agent's owner. These checks only read the
// chain: they send no transaction and move no money, and they pass whether or not an attestation exists yet.
{
  console.log('\nAdult proof…');
  const { checkAdultProof, getRule } = await import('@jellybean/concordium');
  const { checkAgent, chainRegistry } = await import('../packages/guard/src/index.ts');
  const { CATALOGUE } = await import('../apps/merchant-outside/src/server.ts');
  const book = CATALOGUE.find((i) => i.id === 'book-001')!;
  const strictShop = { payTo: merchant.address, facilitatorUrl, requireAdultProof: true };
  const testShop = { ...strictShop, allowSimulatedProof: true };
  const answer = async (config: Parameters<typeof checkAgent>[2]) => {
    const decision = await checkAgent(badge, book, config);
    return decision.ok ? 'ok' : `${decision.reason} (${decision.detail})`;
  };

  const recorded = await getRule(tokenId, RULE_KEYS.adultProof);
  const proof = await checkAdultProof(recorded, parent.address, { allowSimulatedProof: true });
  if (proof.ok) {
    console.log(`      agent ${tokenId} points to ${proof.simulated ? 'a SIMULATED' : 'an'} attestation: ${proof.explorerUrl}`);
    const lenient = await answer(testShop);
    check(lenient === 'ok', 'a shop that requires an adult proof accepts an agent whose owner is attested', lenient);
    const strict = await answer(strictShop);
    check(
      proof.simulated ? strict.startsWith('no_adult_proof') : strict === 'ok',
      proof.simulated ? 'a shop that does not allow simulated proofs refuses a simulated attestation with no_adult_proof' : 'a shop that does not allow simulated proofs accepts the real attestation',
      strict,
    );
  } else {
    console.log(`      agent ${tokenId} has no valid attestation yet (${proof.problem}); checking that it is refused`);
    const refused = await answer(testShop);
    check(refused.startsWith('no_adult_proof'), 'an agent without a valid adult proof is refused with no_adult_proof when the shop requires it', refused);
  }
  const open = await answer({ payTo: merchant.address, facilitatorUrl });
  check(open === 'ok', 'a shop that does not require an adult proof is unaffected', open);

  // Forgery: the owner can write anything into their own agent's record. Here the rule is read as if the
  // owner had pointed it at some other real transaction (a refusal record from this run, or an old transfer).
  const someTransaction = refusalRecords[0]?.transaction ?? '53ad5bbff804ea402976b06323a60cf5f873c4432dfd4e9167a5b371f57befef';
  const withRule = (value: string) => ({
    ...testShop,
    registry: { ...chainRegistry, getRule: async (id: string, key: string) => (key === RULE_KEYS.adultProof ? value : chainRegistry.getRule(id, key)) },
  });
  const forged = await answer(withRule(someTransaction));
  check(forged.startsWith('no_adult_proof'), 'a forged adult proof that points at an unrelated transaction is refused', forged);
  const madeUp = await answer(withRule('verified-adult'));
  check(madeUp.startsWith('no_adult_proof'), 'a forged adult proof that is not a transaction hash is refused', madeUp);
  const missing = await answer(withRule('0'.repeat(64)));
  check(missing.startsWith('no_adult_proof'), 'a forged adult proof that points at a transaction that does not exist is refused', missing);
}


console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
