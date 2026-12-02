# Verifier service (Concordium Verify & Access)

This folder runs Concordium's credential verification service next to the JellyBean API. The service
creates 18+ proof requests and checks the answer a wallet sends back. The API (`apps/api/src/proof.ts`)
talks to it and, when a proof passes, writes the on-chain attestation that shops check.

Sources: the tutorial at <https://docs.concordium.com/en/mainnet/tutorials/verify-access/introduction.html>
and the service's own source and docs in
<https://github.com/Concordium/concordium-misc-tools/tree/main/credential-verification-service>.

## Run it

```sh
pnpm exec tsx infra/verifier/make-key.ts                      # writes .secrets/verifier.export (0600, gitignored)
docker compose -f infra/verifier/docker-compose.yml up -d
curl http://localhost:8001/health                             # "Ok"  (the health route is on the monitoring port)
docker compose -f infra/verifier/docker-compose.yml down      # stop
```

- Image: `concordium/credential-verification-service:0.3.1` (amd64 only; it runs under emulation on Apple silicon).
  The tutorial pins `0.1.0`; `0.3.1` is the newest tag and is the one tested here.
- API on `127.0.0.1:8000`, health and metrics on `127.0.0.1:8001`. The API has no authentication and every call
  spends the account's CCD on an anchor transaction, so it is bound to this machine only. Do not expose it.
- The API finds it through `VERIFIER_SERVICE_URL` (default `http://localhost:8000`).
- The tutorial says `curl http://localhost:8000/health`. On 0.3.1 that answers 404; health is `:8001/health`.
- The key file is the browser wallet's account export format. `make-key.ts` builds it for the dev account named
  `verifier` (`4ov3EhyuF1QEd6Jb7F95AAiSjxkLsV5Qv7TH3Ewr9ApdjeUsaD`), which must hold CCD: each anchor costs
  about 5 CCD on testnet at the moment (the request anchor cost 5.2, our attestation 4.7), and one full proof
  is two anchors plus our attestation, so about 15 CCD.

## The flow

```
browser                          API (proof.ts)                         verifier service            chain
  | connect wallet (WalletConnect)                                                                    
  | POST /proof/request {connectionId} --> POST /verifiable-presentations/create-verification-request
  |                                                                     anchors the request (VRA) --> tx
  | <-- {id, account, verificationRequest}                                                            
  | wallet: "prove you are over 18" -> presentation                                                   
  | POST /proof/verify {id, presentation} -> POST /verifiable-presentations/verify                    
  |                                          {auditRecordId, presentation, verificationRequest}       
  |                                                                     checks the proof              
  |                                                                     anchors the audit (VAA) ----> tx
  |                                        <-- {result:"verified", anchorTransactionHash, ...}        
  |                                        checks the proof names the parent's account                
  |                                        verifier account writes the attestation -----------------> tx
  | <-- 202 {id}; GET /proof/jobs/:id -> {attestation:{transaction, proofTransaction}}                
  | POST /proof/apply -> jb.adultProof = attestation transaction on each agent --------------------> tx per agent
```

### What the API sends to create a request

```json
{
  "connectionId": "<WalletConnect session topic>",
  "resourceId": "http://localhost:3000",
  "contextString": "jellybean:adult:v1:<parent account address>",
  "publicInfo": { "app": "jellybean", "purpose": "adult", "account": "<parent account address>" },
  "requestedClaims": [{
    "type": "identity",
    "source": ["accountCredential"],
    "issuers": ["did:ccd:testnet:idp:0", "did:ccd:testnet:idp:1", "did:ccd:testnet:idp:2", "did:ccd:testnet:idp:3"],
    "statements": [{ "type": "AttributeInRange", "attributeTag": "dob", "lower": "18000101", "upper": "<today minus 18 years, YYYYMMDD>" }]
  }]
}
```

The service answers with the request to hand to the wallet (seen live, 2 Dec 2026):

```json
{
  "type": "ConcordiumVerificationRequestV1",
  "context": {
    "type": "ConcordiumUnfilledContextInformationV1",
    "given": [
      { "label": "Nonce", "context": "3d65d8fd…8a3f" },
      { "label": "ConnectionID", "context": "dev-no-wallet-1" },
      { "label": "ResourceID", "context": "http://localhost:3000" },
      { "label": "ContextString", "context": "jellybean:adult:v1:3EcgTXLD…Wsm6" }
    ],
    "requested": ["BlockHash"]
  },
  "subjectClaims": [{ "type": "identity", "source": ["accountCredential"], "issuers": ["did:ccd:testnet:idp:0", "…"],
                      "statements": [{ "type": "AttributeInRange", "attributeTag": "dob", "lower": "18000101", "upper": "20081202" }] }],
  "transactionRef": "1b0301a33d54efc5dd22050f944397cd014a1d13a625cb7107b9ae1ec3bcd1c3"
}
```

### What comes back from verify

`{ "result": "verified", "anchorTransactionHash": "<hash>", "verificationAuditRecord": {…} }` on success (from the
service's source), or, seen live for a presentation that was altered after it was made:
`{ "result": { "failed": { "code": "presentationUnverifiable", "message": "presentation not cryptographically verifiable" } }, "anchorTransactionHash": null, … }`.
The service writes an audit anchor only when the proof passes.

## Does the proof name the account? How does the API know who proved?

The tutorial does not say, and its example cannot tell: it asks for `"source": ["identityCredential"]`. An
identity-based proof carries a one-off id and names no account. With that source, any adult could make the
proof and it could be attached to anyone's account.

The request format has a second source, `accountCredential`. A proof made from an account credential carries
`credentialSubject.id = did:ccd:testnet:cred:<credential id>`, and the verifier service checks the zero-knowledge
proof against the attribute commitments the chain stores for that credential. A credential id belongs to exactly
one account, and only the holder of the identity behind it can make the proof. So:

1. The API asks for `accountCredential` only.
2. The nonce (made by the service), the connection id and the context string (which carries the parent's account
   address) are part of what is proved, and the request's hash is anchored on chain, so a proof made for another
   site, session or request does not pass.
3. The API keeps the request it created and sends that one to the service with the wallet's answer. It never
   takes the request back from the browser. Each request is good for one answer and expires after 10 minutes.
4. After the service says "verified", the API reads the credential id out of the presentation, asks the chain
   which account it belongs to, and requires that to be the parent's account. Otherwise it answers
   `proof_is_for_another_account` and writes nothing.
5. Only then does the verifier account write the attestation naming that account.

This was checked on testnet with a presentation made from the dev parent account's credential
(`dev-prove.ts`, below): the presentation contained one `ConcordiumAccountBasedCredential` whose credential id
resolved to the parent's account, and the SDK's own verification against the chain succeeded.

## What has been run and what has not

Run against the live service (0.3.1, testnet, 2 Dec 2026):

- Container starts with the generated key file; health answers.
- `POST /proof/request` on the API -> the service anchored the request and returned it
  (anchor <https://ccdexplorer.io/testnet/transaction/1b0301a33d54efc5dd22050f944397cd014a1d13a625cb7107b9ae1ec3bcd1c3>).
- A presentation for that request, made by `dev-prove.ts` from the dev parent account: created, and verified
  against the chain with the SDK (no transaction).
- `POST /proof/verify` with that presentation altered: the service parsed it, rejected it
  (`presentationUnverifiable`), wrote no anchor, and the API answered 422 `proof_failed`. Sending the same
  request id again answered 410 `request_expired`.
- The attestation write, the rule on agents, and the guard's check: run with the simulated attestation.

Not run (each would have cost transactions that were not budgeted):

- `POST /proof/verify` with an unaltered presentation, i.e. the success answer of the service and the real
  attestation that follows. The pieces on either side of it are tested; the join is not.
  `pnpm exec tsx infra/verifier/dev-prove.ts --submit` runs exactly this with the dev keys (two transactions from
  the verifier account, about 10 CCD; it held 10.1 CCD when this was written, so top it up first).
- Anything with a real wallet: the WalletConnect session, the wallet's own presentation (it may wrap it as
  `verifiablePresentationJson`, which the API unwraps as the tutorial does), and whether the Concordium ID wallet
  offers an account-based proof when asked for `accountCredential` only. If it does not, step 4 above fails and
  nothing is attested; see "If the wallet cannot make an account-based proof".

## dev-prove.ts: the wallet's part, with the dev keys

The dev wallet in `.secrets` holds the same seed a browser wallet would, so `dev-prove.ts` can make a real
zero-knowledge proof from the parent account's credential. It is a development tool: the identity is a testnet
one (issued without document checks) and the keys are held by this machine.

```sh
API_URL=http://localhost:4020 pnpm exec tsx infra/verifier/dev-prove.ts            # request + proof + local check
API_URL=http://localhost:4020 pnpm exec tsx infra/verifier/dev-prove.ts --submit   # and attest through /proof/verify
```

An attestation made this way carries a real audit anchor and no `dev-simulated` marker, because a real proof was
checked. Say plainly in the demo that the wallet was a script.

## What the wallet step still needs (web)

1. Add `@concordium/verification-web-ui` and a WalletConnect project id (`NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID`).
2. On `session_approved` (it gives the session `topic`): `POST /api/proof/request {connectionId: topic}`, then
   `sdk.sendPresentationRequest(verificationRequest, topic)`.
3. On `presentation_received`: `POST /api/proof/verify {id, presentation}`, poll `GET /api/proof/jobs/:id`.
4. `POST /api/proof/apply`. In wallet mode the rule transactions must be signed by the parent's wallet; today
   that route signs with the dev key and answers 403 `sign_in_your_wallet` when the dev signer is off.

The wallet must hold the account that owns the agents. In this build that is the dev `parent` account, so the
wallet would have to be restored from the dev seed phrase, or the agents registered from the wallet's own account.

## If the wallet cannot make an account-based proof

Not built. The fallback keeps the identity-based proof and adds a second fact: the parent's account signs the
request's nonce (a plain account signature, checked against the account's keys on chain). That shows "someone
over 18 and the holder of this account acted together in one session", which is weaker than "the holder of this
account is over 18", and the attestation should say which one it is.

## Production notes

- Use one account for the service's anchors and a different one for attestations. Here both use `verifier`,
  which works (the service refetches its nonce after a mismatch; the API retries once) but is not tidy.
- Set `ALLOW_SIMULATED_PROOF=0` on the API and on every shop. Do not deploy `/proof/dev-attest` (it is off
  whenever the dev signer is off).
- Keep the verifier key in a key service. Whoever holds it can declare any account an adult.
- An attestation cannot be withdrawn. A shop drops a bad verifier by removing it from `trustedVerifiers`; there is
  no way yet to cancel a single attestation or to make one expire.
