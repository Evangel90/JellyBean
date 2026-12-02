// Stands in for the parent's wallet, for development only.
//
// The dev wallet in .secrets holds the same identity and keys a browser wallet would, so this script
// can do what the wallet does: take an 18+ request, make the zero-knowledge proof from the parent
// account's credential, and hand the presentation back. The proof is real (the verifier service and
// the chain check it like any other); what is not real is the identity, which testnet issues without
// document checks, and the custody: on mainnet only the parent's own wallet can do this.
//
//   pnpm exec tsx infra/verifier/dev-prove.ts                    make the proof and check it locally (no transaction
//                                                                beyond the request anchor the API asks the service for)
//   pnpm exec tsx infra/verifier/dev-prove.ts --request f.json   reuse a saved /proof/request answer (no new anchor)
//   pnpm exec tsx infra/verifier/dev-prove.ts --submit           also send it to POST /proof/verify, which writes the
//                                                                audit anchor and the attestation (two transactions)
// API_URL defaults to http://localhost:4020.
import fs from 'node:fs';
import { CredentialRegistrationId, TransactionHash, VerifiablePresentationV1, VerificationRequestV1, createAccountCommitmentInputWithHdWallet } from '@concordium/web-sdk';
import { CODE_URI_FILE, account, client, getJson, hdWallet, loadState } from '@jellybean/concordium';

const args = process.argv.slice(2);
const submit = args.includes('--submit');
const requestFile = args.includes('--request') ? args[args.indexOf('--request') + 1] : undefined;
const api = (process.env.API_URL ?? 'http://localhost:4020').replace(/\/+$/, '');
const name = process.env.PARENT_ACCOUNT ?? 'parent';

const state = loadState();
const entry = state?.accounts[name];
if (!state || !entry) throw new Error(`No dev account named "${name}".`);
const parent = account(name);

const post = async (path: string, body: unknown) => {
  const res = await fetch(`${api}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return { status: res.status, body: (await res.json()) as any };
};

// 1. The request, as the wallet would receive it.
let asked: { id: string; account: string; verificationRequest: VerificationRequestV1.JSON };
if (requestFile) {
  asked = JSON.parse(fs.readFileSync(requestFile, 'utf8'));
} else {
  const res = await post('/proof/request', { connectionId: `dev-prove-${Date.now()}` });
  if (res.status !== 200) throw new Error(`/proof/request answered ${res.status}: ${JSON.stringify(res.body)}`);
  asked = res.body;
}
if (asked.account !== parent.address) throw new Error(`The request is for ${asked.account}, not the "${name}" account.`);
const request = VerificationRequestV1.fromJSON(asked.verificationRequest);
console.log(`Request ${asked.id}, anchored in ${asked.verificationRequest.transactionRef}`);
// A wallet takes long enough that the anchor is final by the time it proves; a script has to wait for it.
await client.waitForTransactionFinalization(TransactionHash.fromHexString(String(asked.verificationRequest.transactionRef)));

// 2. The proof, from the parent account's own credential.
const info = await client.getAccountInfo(parent.accountAddress);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const credential = (Object.values(info.accountCredentials)[0] as any).value.contents;
const identity = await getJson<any>(fs.readFileSync(CODE_URI_FILE, 'utf8').trim());
const attributeList = identity.token.identityObject.value.attributeList;
const wanted = request.subjectClaims[0].statements;
const statements = VerifiablePresentationV1.noRevealRequestedStatements(wanted);
const claims = VerifiablePresentationV1.createAccountClaims('Testnet', CredentialRegistrationId.fromHexString(credential.credId), credential.ipIdentity, statements);
const input = createAccountCommitmentInputWithHdWallet(wanted as any, credential.ipIdentity, attributeList, hdWallet(state), state.identityIndex, entry.credNumber);
const presentation = await VerifiablePresentationV1.createFromAnchor(client, request, [claims], [input], []);
const json = presentation.toJSON();
console.log('Presentation made. Each credential in it:');
for (const c of json.verifiableCredential) console.log(`  ${c.type[2]}  subject ${c.credentialSubject.id}  statement ${JSON.stringify(c.credentialSubject.statement)}`);

// 3. Check it the way a verifier would, against the chain. No transaction.
const checked = await VerifiablePresentationV1.verifyWithNode(presentation, client, 'Testnet');
console.log(`Local check against the chain: ${checked.type}${checked.type === 'failed' ? ` (${checked.error.message})` : ''}`);
const owner = await client.getAccountInfo(CredentialRegistrationId.fromHexString(credential.credId));
console.log(`The credential in the proof belongs to account ${owner.accountAddress.address} (${owner.accountAddress.address === parent.address ? 'the parent' : 'NOT the parent'})`);

if (process.env.SAVE_PRESENTATION) fs.writeFileSync(process.env.SAVE_PRESENTATION, JSON.stringify(json, null, 2));

// 4. Hand it to the API, which checks it through the verifier service and writes the attestation.
if (submit) {
  const res = await post('/proof/verify', { id: asked.id, presentation: json });
  if (res.status !== 202) throw new Error(`/proof/verify answered ${res.status}: ${JSON.stringify(res.body)}`);
  for (;;) {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    const job = (await (await fetch(`${api}/proof/jobs/${res.body.id}`)).json()) as any;
    if (job.status === 'pending') continue;
    console.log(`/proof/verify: HTTP ${job.httpStatus}`, JSON.stringify(job.result, null, 2));
    break;
  }
} else {
  console.log('Not submitted. Run again with --submit to send it to /proof/verify (two transactions from the verifier account).');
}
process.exit(0);
