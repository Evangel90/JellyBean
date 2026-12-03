// End-to-end for a family that signs with the parent's own wallet, without a browser.
// This script plays the wallet: it holds a testnet account ("e2e-parent"), signs the sign-in message,
// and signs and sends every transaction the API hands to "the wallet" exactly as the browser wallet
// would (JSON parameters + schema -> bytes -> an Update transaction from the parent's account).
// The API never sees that key: it only gets the address in the family header.
//
// Run it against YOUR OWN API instance, not the dev server:
//   PORT=4420 REQUIRE_ADULT_PROOF=1 ALLOW_SIMULATED_PROOF=1 JB_ALLOWANCE_JOB=0 pnpm --filter @jellybean/api start
//   API_URL=http://localhost:4420 pnpm tsx scripts/e2e-wallet-family.ts
//
// What is NOT real here, said plainly:
//  - The 18+ proof. Creating an agent needs the parent's attestation, and a real one needs a wallet
//    and the verifier service. This script writes an attestation for e2e-parent straight from the
//    verifier account, marked "dev-simulated" on chain, and puts its hash in the family's proof.json
//    so the API can find it. That is why the API must run with ALLOW_SIMULATED_PROOF=1. The API's own
//    simulated-proof route (/proof/dev-attest) is demo-only and is checked to refuse this family.
//  - The wallet. e2e-parent's key comes from the dev wallet file, the same file the API reads. The
//    API does not use it (the family's owner is an external account), but it could.
//
// It spends testnet CCD: about 75 CCD in fees per run from e2e-parent, for the four contract calls the
// wallet signs (register, link wallet, pause, revoke). e2e-parent is topped up from the demo treasury
// to 110 CCD when it holds less than 95. The agent it creates is revoked at the end.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Buffer } from 'node:buffer';
import { AccountAddress, CcdAmount, ContractAddress, Energy, ReceiveName, TransactionExpiry, TransactionHash, serializeTypeValue, signMessage } from '@concordium/web-sdk';
import { Transaction } from '@concordium/web-sdk/transactions';
import {
  JELLYBEAN_VERIFIER,
  SECRETS_DIR,
  SIMULATED_PROOF,
  account,
  balanceOf,
  checkAdultProof,
  client,
  createAgentAccount,
  explorerTx,
  writeAttestation,
  type Account,
  type WalletCall,
} from '@jellybean/concordium';

const api = (process.env.API_URL ?? 'http://localhost:4420').replace(/\/+$/, '');
// Measured on testnet: a registry call costs 14 to 27 CCD in fees (more than a plain transfer, about 4.7),
// so the four calls of one run come to about 75 CCD. The account is topped up to FUND_TO when it holds less than FUND_BELOW.
const FUND_BELOW = 95_000_000n;
const FUND_TO = 110_000_000n;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

let failures = 0;
function check(ok: boolean, label: string, detail = ''): boolean {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `\n      ${detail}` : ''}`);
  return ok;
}
const short = (value: unknown) => JSON.stringify(value)?.slice(0, 300) ?? String(value);

// ---- HTTP, as the web app's server would call the API ----

interface Answer {
  status: number;
  body: any;
}
async function call(method: string, path: string, family: string | undefined, body?: unknown): Promise<Answer> {
  const headers: Record<string, string> = {};
  if (family) headers['x-jb-family'] = family;
  if (process.env.JB_API_KEY) headers['x-jb-api-key'] = process.env.JB_API_KEY;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const res = await fetch(`${api}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: res.status, body: await res.json().catch(() => null) };
}

// ---- the chain, as a wallet uses it ----

/** Signs and sends one transaction from an account whose key this script holds. Returns the hash once the node has it. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function sendFrom(sender: Account, initial: any): Promise<string> {
  const { nonce } = await client.getNextAccountNonce(sender.accountAddress);
  const tx = initial.addMetadata({ sender: sender.accountAddress, nonce, expiry: TransactionExpiry.futureMinutes(5) }).build();
  const signed = await Transaction.signAndFinalize(tx as Transaction.Signable, sender.signer);
  return (await client.sendTransaction(signed)).toString();
}

/** What the browser wallet does with a pending call: serialise the JSON with the schema, sign, send. */
function walletSend(parent: Account, wanted: WalletCall): Promise<string> {
  const schema = Buffer.from(wanted.parameterSchema, 'base64');
  const message = serializeTypeValue(wanted.parameters, schema.buffer.slice(schema.byteOffset, schema.byteOffset + schema.byteLength) as ArrayBuffer);
  return sendFrom(
    parent,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (Transaction.updateContract as any)(
      {
        amount: CcdAmount.zero(),
        address: ContractAddress.create(wanted.contract.index, wanted.contract.subindex),
        receiveName: ReceiveName.fromString(wanted.receiveName),
        message,
      },
      Energy.create(wanted.maxEnergy),
    ),
  );
}

interface Prompt {
  id: string;
  label: string;
  call: WalletCall;
}
const answered = new Set<string>();
const prompts: { label: string; receiveName: string; transaction?: string; result: Answer }[] = [];

/** Looks at what the wallet is being asked and answers each new request once. `decline` says no instead of signing. */
async function answerPrompts(parent: Account, decline = false): Promise<void> {
  const { status, body } = await call('GET', '/wallet/pending', parent.address);
  if (status !== 200) return;
  for (const prompt of (body.pending ?? []) as Prompt[]) {
    if (answered.has(prompt.id)) continue;
    answered.add(prompt.id);
    if (decline) {
      const result = await call('POST', `/wallet/pending/${prompt.id}`, parent.address, { rejected: true });
      prompts.push({ label: prompt.label, receiveName: prompt.call.receiveName, result });
      console.log(`      wallet: declined "${prompt.label}"`);
      continue;
    }
    let transaction: string;
    try {
      transaction = await walletSend(parent, prompt.call);
    } catch (err) {
      // What a wallet does when it cannot send (not enough CCD, say): it tells the page, which reports a decline.
      console.log(`      wallet: could not send "${prompt.label}" (energy ${prompt.call.maxEnergy}): ${String((err as Error).message ?? err).slice(0, 160)}`);
      const result = await call('POST', `/wallet/pending/${prompt.id}`, parent.address, { rejected: true });
      prompts.push({ label: prompt.label, receiveName: prompt.call.receiveName, result });
      continue;
    }
    console.log(`      wallet: signed "${prompt.label}" (${prompt.call.receiveName}, energy ${prompt.call.maxEnergy})  ${explorerTx(transaction)}`);
    // The API waits for the chain to finalize it and checks it is the call it asked for.
    const result = await call('POST', `/wallet/pending/${prompt.id}`, parent.address, { transaction });
    prompts.push({ label: prompt.label, receiveName: prompt.call.receiveName, transaction, result });
  }
}

/** Keeps answering the wallet until `done` returns something, or gives up after `limitMs`. */
async function whileSigning<T>(parent: Account, done: () => Promise<T | undefined>, limitMs = 240_000, decline = false): Promise<T | undefined> {
  const started = Date.now();
  while (Date.now() - started < limitMs) {
    await answerPrompts(parent, decline);
    const result = await done();
    if (result !== undefined) return result;
    await sleep(1500);
  }
  return undefined;
}

/** A request that only answers after the wallet has: sent first, then the wallet is worked until it settles. */
async function signedRequest(parent: Account, method: string, path: string, body: unknown, decline = false): Promise<Answer | undefined> {
  let settled: Answer | undefined;
  const pending = call(method, path, parent.address, body).then((answer) => (settled = answer));
  const result = await whileSigning(parent, async () => settled, 150_000, decline);
  if (!result) void pending.catch(() => undefined);
  return result;
}

// ---- the run ----

const health = await call('GET', '/health', undefined).catch((err) => ({ status: 0, body: String((err as Error).message) }));
if (health.status !== 200) {
  console.log(`FAIL  the API at ${api} is not answering (${short(health.body)}). Start your own instance first; see the top of this file.`);
  process.exit(1);
}

console.log('The parent account…');
const created = await createAgentAccount('e2e-parent');
const parent = account('e2e-parent');
let funds = await balanceOf(parent.address);
if (funds < FUND_BELOW) {
  const treasury = account('treasury');
  const topUp = FUND_TO - funds;
  console.log(`      e2e-parent holds ${Number(funds) / 1e6} CCD; sending ${Number(topUp) / 1e6} CCD from the demo treasury`);
  const send = () => sendFrom(treasury, Transaction.transfer({ toAddress: AccountAddress.fromBase58(parent.address), amount: CcdAmount.fromMicroCcd(topUp) }));
  // The dev server may be sending from the treasury at the same moment; a taken nonce is worth one more try.
  const hash = await send().catch(async (err) => {
    if (!/nonce|duplicate/i.test(String((err as Error).message ?? err))) throw err;
    await sleep(4000);
    return send();
  });
  await client.waitForTransactionFinalization(TransactionHash.fromHexString(hash));
  funds = await balanceOf(parent.address);
}
const fundsAtStart = funds;
check(funds >= FUND_BELOW, `e2e-parent ${parent.address} exists${created.transaction ? ' (created now)' : ''} and holds ${Number(funds) / 1e6} CCD`);

console.log('\nSign in…');
const message = `Sign in to JellyBean\nAccount: ${parent.address}\nNonce: ${Date.now()}-${Math.random().toString(36).slice(2)}`;
const signature = await signMessage(parent.accountAddress, message, parent.signer);
const signIn = await call('POST', '/auth/verify-signature', undefined, { address: parent.address, message, signature });
check(signIn.status === 200 && signIn.body?.ok === true && typeof signIn.body?.jar === 'string', 'the wallet signature is accepted and the family gets a jar', short(signIn.body));
const jar: string = signIn.body?.jar ?? '';
const wrong = await call('POST', '/auth/verify-signature', undefined, { address: parent.address, message: `${message}!`, signature });
check(wrong.status === 401 && wrong.body?.error === 'signature_not_valid', 'the same signature over a different message is refused', `${wrong.status} ${short(wrong.body)}`);
const notMine = await call('POST', '/auth/verify-signature', undefined, { address: account('parent').address, message, signature });
check(notMine.status === 401, 'the signature does not sign in as another account', `${notMine.status} ${short(notMine.body)}`);
if (failures) {
  console.log('\nSign-in failed, so nothing else can be checked.');
  process.exit(1);
}

const me = await call('GET', '/families/me', parent.address);
check(
  me.status === 200 && me.body.id === parent.address && me.body.demo === false && me.body.signing === 'wallet' && me.body.parent?.address === parent.address && me.body.jar?.address === jar,
  'GET /families/me: this family signs in its wallet',
  short(me.body),
);
const demoMe = await call('GET', '/families/me', undefined);
check(demoMe.status === 200 && demoMe.body.demo === true && demoMe.body.signing === 'server' && demoMe.body.jar?.address !== jar, 'GET /families/me with no header is still the demo family, signed by the server', short(demoMe.body));

console.log('\nThe new family starts empty…');
const [demoBefore, mineBefore] = await Promise.all([call('GET', '/family', undefined), call('GET', '/family', parent.address)]);
const demoIds: string[] = (demoBefore.body?.agents ?? []).map((a: any) => String(a.tokenId));
const demoAgent = demoIds.includes('1645') ? '1645' : (demoIds[0] ?? '1645');
const mineIdsBefore: string[] = (mineBefore.body?.agents ?? []).map((a: any) => String(a.tokenId));
const demoNames = new Set((demoBefore.body?.agents ?? []).map((a: any) => a.profile?.child));
check(
  mineBefore.status === 200 &&
    mineBefore.body.parent?.address === parent.address &&
    mineBefore.body.treasury?.address === jar &&
    mineBefore.body.signing === 'wallet' &&
    mineBefore.body.devSigner === true &&
    mineIdsBefore.every((id) => !demoIds.includes(id)) &&
    (mineBefore.body.agents ?? []).every((a: any) => a.status === 'revoked' && a.owner === parent.address),
  `GET /family: its own parent and jar, and no agents but ones this script revoked earlier (${mineIdsBefore.length})`,
  mineBefore.status === 200 ? `agents: ${mineIdsBefore.join(', ') || 'none'}; demo has ${demoIds.join(', ')}` : short(mineBefore.body),
);
const children = await call('GET', '/children', parent.address);
check(children.status === 200 && (children.body.children ?? []).length === 0, 'GET /children: no children, and none of the demo family’s', short(children.body));
check(demoBefore.status === 200 && demoIds.length > 0 && demoBefore.body.signing === 'server', `the demo family still lists its own agents (${demoIds.join(', ')})`, demoBefore.status === 200 ? '' : short(demoBefore.body));

console.log('\nThe 18+ proof (simulated: see the top of this file)…');
const noProof = await call('POST', '/proof/dev-attest', parent.address, {});
check(noProof.status === 404 && noProof.body?.error === 'not_available', 'the simulated-proof route is not available to a wallet family', `${noProof.status} ${short(noProof.body)}`);
const proofFile = join(SECRETS_DIR, 'families', parent.address, 'proof.json');
const stored = existsSync(proofFile) ? (JSON.parse(readFileSync(proofFile, 'utf8')) as Record<string, { transaction: string }>)[parent.address] : undefined;
let attestation = stored?.transaction;
if (attestation && !(await checkAdultProof(attestation, parent.address, { allowSimulatedProof: true })).ok) attestation = undefined;
if (!attestation) {
  const verifier = account(process.env.JB_VERIFIER_ACCOUNT ?? 'verifier');
  if (verifier.address !== JELLYBEAN_VERIFIER) throw new Error('The dev wallet does not hold the trusted verifier account, so no attestation can be written.');
  attestation = await writeAttestation(verifier, parent.address, SIMULATED_PROOF);
  writeFileSync(proofFile, JSON.stringify({ [parent.address]: { transaction: attestation, proofReference: SIMULATED_PROOF, at: new Date().toISOString() } }, null, 2), { mode: 0o600 });
  console.log(`      wrote a dev-simulated attestation for e2e-parent: ${explorerTx(attestation)}`);
}
const proof = await call('GET', '/proof/status', parent.address);
check(
  proof.status === 200 && proof.body.attested === true && proof.body.simulated === true && proof.body.parent?.address === parent.address && proof.body.signing === 'wallet' && proof.body.attestation?.transaction === attestation,
  'GET /proof/status: the family’s own (simulated) attestation is found on chain',
  short({ attested: proof.body?.attested, simulated: proof.body?.simulated, parent: proof.body?.parent?.address, signing: proof.body?.signing }),
);

console.log('\nCreate a child agent; the wallet signs twice…');
const agentName = 'Testbean';
const start = await call('POST', '/agents', parent.address, { child: 'Tess', agent: agentName, avatar: 'mint', ageBand: '8-12', maxPerPurchaseMicroCcd: '2000000' });
check(start.status === 202 && typeof start.body?.jobId === 'string', 'POST /agents starts a creation job', `${start.status} ${short(start.body)}`);
let tokenId: string | undefined;
if (start.status === 202) {
  const promptsBefore = prompts.length;
  const job = await whileSigning(parent, async () => {
    const { body } = await call('GET', `/agents/jobs/${start.body.jobId}`, parent.address);
    return body?.status === 'running' ? undefined : body;
  });
  const mine = prompts.slice(promptsBefore);
  check(
    mine.length === 2 && mine[0]!.label === `Register ${agentName}` && mine[1]!.label === `Link ${agentName}'s wallet` && mine.every((p) => p.result.status === 200 && p.result.body?.ok === true),
    'the wallet was asked twice, with readable labels, and both transactions were confirmed as the calls asked for',
    mine.map((p) => `"${p.label}" ${p.receiveName} -> ${p.result.status} ${short(p.result.body)}`).join('\n      '),
  );
  check(job?.status === 'done' && /^\d+$/.test(String(job?.tokenId)) && job?.verifiedAdult === true, `the job finished with agent ${job?.tokenId}`, job?.status === 'done' ? `badge ${job.badge}, wallet ${job.wallet}` : short(job));
  if (job?.status === 'done') tokenId = String(job.tokenId);
  const otherFamily = await call('GET', `/agents/jobs/${start.body.jobId}`, undefined);
  check(otherFamily.status === 404, 'the demo family cannot read this family’s creation job', `${otherFamily.status}`);
}

if (tokenId) {
  console.log('\nThe agent belongs to this family only…');
  const [view, demoView, demoAfter, mineAfter, demoTimeline] = await Promise.all([
    call('GET', `/agents/${tokenId}`, parent.address),
    call('GET', `/agents/${tokenId}`, undefined),
    call('GET', '/family', undefined),
    call('GET', '/family', parent.address),
    call('GET', `/agents/${tokenId}/timeline`, undefined),
  ]);
  check(
    view.status === 200 && view.body.owner === parent.address && view.body.profile?.child === 'Tess' && view.body.status === 'active' && view.body.signing === 'wallet' && view.body.verifiedAdult === true && view.body.adultProofSimulated === true,
    `GET /agents/${tokenId}: owned by e2e-parent, active, verified (simulated), named Tess`,
    short({ owner: view.body?.owner, profile: view.body?.profile, status: view.body?.status, verifiedAdult: view.body?.verifiedAdult, problem: view.body?.adultProofProblem }),
  );
  check(demoView.status === 404 && demoView.body?.error === 'not_your_agent', `the demo family is refused GET /agents/${tokenId}`, `${demoView.status} ${short(demoView.body)}`);
  check(demoTimeline.status === 404 && demoTimeline.body?.error === 'not_your_agent', `the demo family is refused GET /agents/${tokenId}/timeline`, `${demoTimeline.status} ${short(demoTimeline.body)}`);
  const demoIdsAfter: string[] = (demoAfter.body?.agents ?? []).map((a: any) => String(a.tokenId));
  check(demoAfter.status === 200 && !demoIdsAfter.includes(tokenId) && demoIdsAfter.length === demoIds.length, 'the demo family’s list does not include the new agent', demoIdsAfter.join(', '));
  const mineAgents: any[] = mineAfter.body?.agents ?? [];
  check(
    mineAfter.status === 200 && mineAgents.some((a) => String(a.tokenId) === tokenId) && mineAgents.every((a) => !demoIds.includes(String(a.tokenId)) && !(demoNames.has(a.profile?.child) && a.profile?.child !== 'Child')),
    'this family’s list has the new agent and none of the demo’s agents or children’s names',
    mineAgents.map((a) => `${a.tokenId} ${a.profile?.child} (${a.status})`).join(', '),
  );

  console.log('\nThe demo family’s agents are out of reach…');
  const promptsAtRefusal = prompts.length;
  const refusals: [string, Answer, number, string][] = [
    [`POST /agents/${demoAgent}/rules`, await call('POST', `/agents/${demoAgent}/rules`, parent.address, { paused: true }), 403, 'not_your_agent'],
    [`GET /agents/${demoAgent}`, await call('GET', `/agents/${demoAgent}`, parent.address), 404, 'not_your_agent'],
    [`GET /agents/${demoAgent}/timeline`, await call('GET', `/agents/${demoAgent}/timeline`, parent.address), 404, 'not_your_agent'],
    [`GET /agents/${demoAgent}/allowance`, await call('GET', `/agents/${demoAgent}/allowance`, parent.address), 404, 'not_your_agent'],
    [`PUT /agents/${demoAgent}/allowance`, await call('PUT', `/agents/${demoAgent}/allowance`, parent.address, { weeklyMicroCcd: '1000000' }), 403, 'not_your_agent'],
    [`POST /agents/${demoAgent}/topup`, await call('POST', `/agents/${demoAgent}/topup`, parent.address, { amountMicroCcd: '1000' }), 403, 'not_your_agent'],
    [`POST /agents/${demoAgent}/buy`, await call('POST', `/agents/${demoAgent}/buy`, parent.address, { itemId: 'book-001' }), 403, 'not_your_agent'],
    [`POST /agents/${demoAgent}/revoke`, await call('POST', `/agents/${demoAgent}/revoke`, parent.address, {}), 403, 'not_your_agent'],
    [`GET /agents/${demoAgent}/chat/history`, await call('GET', `/agents/${demoAgent}/chat/history`, parent.address), 404, 'not_your_agent'],
    [`POST /agents/${demoAgent}/chat`, await call('POST', `/agents/${demoAgent}/chat`, parent.address, { messages: [{ role: 'user', content: 'hello' }] }), 404, 'not_your_agent'],
    [`GET /agents/${demoAgent}/pin`, await call('GET', `/agents/${demoAgent}/pin`, parent.address), 404, 'not_your_agent'],
    [`PUT /agents/${demoAgent}/pin`, await call('PUT', `/agents/${demoAgent}/pin`, parent.address, { pin: '1234' }), 404, 'not_your_agent'],
    [`POST /agents/${demoAgent}/pin/check`, await call('POST', `/agents/${demoAgent}/pin/check`, parent.address, { pin: '1234' }), 404, 'not_your_agent'],
    [`GET /agents/${demoAgent}/evm`, await call('GET', `/agents/${demoAgent}/evm`, parent.address), 404, 'not_your_agent'],
    [`POST /agents/${demoAgent}/evm/link`, await call('POST', `/agents/${demoAgent}/evm/link`, parent.address, {}), 403, 'not_your_agent'],
    [`POST /agents/${demoAgent}/goals/x/contribute`, await call('POST', `/agents/${demoAgent}/goals/nope-0000/contribute`, parent.address, { amountMicroCcd: '1000' }), 404, 'unknown_goal'],
  ];
  const leaks = refusals.filter(([, answer, status, error]) => answer.status !== status || answer.body?.error !== error);
  check(leaks.length === 0, `with this family’s header, ${refusals.length} routes on the demo agent ${demoAgent} are all refused`, leaks.map(([what, answer]) => `${what} -> ${answer.status} ${short(answer.body)}`).join('\n      '));
  await sleep(1000);
  const stray = await call('GET', '/wallet/pending', parent.address);
  check(prompts.length === promptsAtRefusal && (stray.body?.pending ?? []).length === 0, 'none of those refusals asked the wallet for anything', short(stray.body));
  const demoPending = await call('GET', '/wallet/pending', undefined);
  check(demoPending.status === 200 && (demoPending.body?.pending ?? []).length === 0, 'the demo family has nothing waiting for a wallet', short(demoPending.body));

  console.log('\nThe family shop is per family…');
  const stranger = account('merchantOutside').address; // a real address that has never signed in
  const [shelf, demoShelf, unknownShelf, badShelf, notPublic] = await Promise.all([
    call('GET', `/familyshop/items?family=${parent.address}`, undefined),
    call('GET', '/familyshop/items', undefined),
    call('GET', `/shops/family/items?family=${stranger}`, undefined),
    call('GET', '/familyshop/items?family=nonsense', undefined),
    call('GET', `/family?family=${parent.address}`, undefined),
  ]);
  check(shelf.status === 200 && Array.isArray(shelf.body) && demoShelf.status === 200, 'GET /familyshop/items?family=<address> answers with that family’s shelf', `${shelf.status} ${short(shelf.body)}`);
  check(unknownShelf.status === 404 && unknownShelf.body?.error === 'unknown_family' && !existsSync(join(SECRETS_DIR, 'families', stranger)), 'naming a family that never signed in is refused and creates nothing', `${unknownShelf.status} ${short(unknownShelf.body)}`);
  check(badShelf.status === 400 && badShelf.body?.error === 'invalid_family', 'naming something that is not a family is refused', `${badShelf.status} ${short(badShelf.body)}`);
  check(notPublic.status === 200 && notPublic.body?.parent?.address !== parent.address, '?family= is ignored outside the family shop’s public routes', short(notPublic.body?.parent));

  console.log('\nPause it; the wallet signs…');
  let before = prompts.length;
  const paused = await signedRequest(parent, 'POST', `/agents/${tokenId}/rules`, { paused: true });
  check(
    paused?.status === 200 && paused.body.transactions?.length === 1 && prompts.length === before + 1 && prompts[before]!.label === `Pause ${agentName}` && prompts[before]!.transaction === paused.body.transactions[0],
    `POST /agents/${tokenId}/rules answered once the wallet had signed "Pause ${agentName}"`,
    paused ? `${paused.status} ${short(paused.body)}` : 'no answer',
  );
  let badge: Answer | undefined;
  for (let i = 0; i < 15 && badge?.body?.status !== 'paused'; i++) {
    if (i) await sleep(2000);
    badge = await call('GET', `/badge/${tokenId}`, undefined);
  }
  check(badge?.status === 200 && badge.body.status === 'paused' && badge.body.owner === undefined && badge.body.profile === undefined, `GET /badge/${tokenId} (public, no family) shows it paused`, short({ status: badge?.body?.status, verifiedAdult: badge?.body?.verifiedAdult }));

  console.log('\nResume it, but say no in the wallet…');
  before = prompts.length;
  const declined = await signedRequest(parent, 'POST', `/agents/${tokenId}/rules`, { paused: false }, true);
  check(
    declined?.status === 409 && declined.body?.error === 'wallet_declined' && prompts.length === before + 1 && prompts[before]!.label === `Resume ${agentName}`,
    'a decline in the wallet comes back as 409 wallet_declined, and nothing was sent',
    declined ? `${declined.status} ${short(declined.body)}` : 'no answer',
  );
  const still = await call('GET', `/badge/${tokenId}`, undefined);
  check(still.body?.status === 'paused', 'the agent is still paused', short(still.body?.status));

  console.log('\nRevoke it; the wallet signs…');
  before = prompts.length;
  const revoke = await call('POST', `/agents/${tokenId}/revoke`, parent.address, {});
  check(revoke.status === 202 && typeof revoke.body?.id === 'string', 'POST revoke starts a job', `${revoke.status} ${short(revoke.body)}`);
  if (revoke.status === 202) {
    const job = await whileSigning(parent, async () => {
      const { body } = await call('GET', `/agents/${tokenId}/revoke/${revoke.body.id}`, parent.address);
      return body?.status === 'pending' ? undefined : body;
    });
    check(
      job?.status === 'done' && prompts.length === before + 1 && prompts[before]!.label === `Revoke ${agentName}` && job.steps?.[0]?.transaction === prompts[before]!.transaction,
      `the revoke finished once the wallet had signed "Revoke ${agentName}"`,
      short(job),
    );
    let gone: Answer | undefined;
    for (let i = 0; i < 15 && gone?.body?.status !== 'revoked'; i++) {
      if (i) await sleep(2000);
      gone = await call('GET', `/badge/${tokenId}`, undefined);
    }
    check(gone?.body?.status === 'revoked', `GET /badge/${tokenId} shows it revoked`, short(gone?.body?.status));
  }
}

const fundsAtEnd = await balanceOf(parent.address);
console.log(`\ne2e-parent spent ${Number(fundsAtStart - fundsAtEnd) / 1e6} CCD in fees for ${prompts.filter((p) => p.transaction).length} transactions (${Number(fundsAtEnd) / 1e6} CCD left).`);
console.log(failures ? `${failures} check(s) FAILED` : 'All checks passed');
process.exit(failures ? 1 : 0);
