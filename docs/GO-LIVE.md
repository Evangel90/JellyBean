# Go-live plan

What it takes to move JellyBean from the testnet build to real families on Concordium mainnet.

## 1. Identity: a real adult behind every agent

- **How it works:** the parent proves "over 18" once with Concordium Verify & Access. Our verifier account then writes one record on chain (an attestation) that names the parent's account and the audit anchor of the proof. Each agent's `jb.adultProof` rule points to that record. A shop's guard follows the pointer and accepts it only if a verifier it trusts sent the record and the record names the agent's current owner. A parent cannot forge it by writing the rule themselves, copying another family's value, or keeping it after the agent changes hands.
- **Built and running on testnet:** the attestation, the guard's check (`requireAdultProof`, `trustedVerifiers`), the badge page's "verified adult" using the same check, the API routes (`/proof/status`, `/proof/apply`), Concordium's verifier service in Docker (`infra/verifier`), and the request and verify routes for the real proof (`/proof/request`, `/proof/verify`).
- **Run with a real wallet:** a parent has signed in with the Concordium browser wallet and completed the 18+ proof on testnet. The onboarding page asks the wallet for the proof and posts it to `/proof/verify`; the verifier service checks and anchors it. For automated checks, `infra/verifier/dev-prove.ts` makes the same proof from the test parent's keys.
- **The proof is tied to the account.** We ask for a proof from the account's own credential, not from the identity alone. The proof names that credential, the chain says which account it belongs to, and we attest only if it is the parent's account. (The tutorial's default, an identity-only proof, names no account.)
- **Testing shortcut, to remove:** a development build can write an attestation with no proof. It is marked `dev-simulated` on chain and shown as "simulated" on every screen. Shops accept it only when `ALLOW_SIMULATED_PROOF` is not `0`; that is the default today so the demo can run. **Mainnet: set `ALLOW_SIMULATED_PROOF=0` on the API and every shop, set `REQUIRE_ADULT_PROOF=1`, and run with the dev signer off (which removes `/proof/dev-attest`).**
- **Mainnet:** identities come from licensed identity providers, so "over 18" rests on a checked document; testnet identities are issued without checks. The verifier key moves to a key service, the service's anchor account is separated from the attestation account, and attestations get an expiry or a way to withdraw one (today a shop can only stop trusting a whole verifier).

### The child's age band

- **Now:** the parent states the band. A shop trusts it because a verified adult is accountable for the agent. Nothing proves the child's age.
- **What the chain supports:** an identity can prove "date of birth is between two dates" in zero knowledge, the same kind of proof as the 18+ one, so a band such as 8 to 12 is one statement (`addAgeInRange` in `@concordium/web-sdk`).
- **What stands in the way on mainnet:** a child would need their own Concordium identity. Concordium's mobile wallet terms require users to be 18, its privacy policy says its services are not directed at children, and Notabene (one of the two identity providers for individuals) excludes under-18s. Digital Trust Solutions states no age rule that we found. Sources are in the commit that added this section.
- **The route that could work:** a Web3 ID credential. A trusted issuer (the parent's verified identity, a school, or JellyBean as a regulated party) issues the child's agent a credential holding a date of birth, and the agent proves the band from it. Not built, and it needs checking that Verify & Access accepts Web3 ID credentials.

## 2. Keys: the parent signs, we don't

- **Now, a real family:** the parent signs in with their Concordium browser wallet, and every registry call (register, rule change, pause, revoke, attaching the proof) is handed to that wallet to sign and send. The server never has the parent's key. It still holds the family jar's key and the agents' keys. Sign-in with the real browser wallet has run on testnet, and `scripts/e2e-wallet-family.ts` checks the whole flow by playing the wallet. See `docs/FAMILIES.md`.
- **Now, the demo family:** the API holds the parent, treasury and agent keys (custodial, development only).
- **Mainnet:** no demo custody; the parent's wallet is the only way in, on desktop or on mobile via WalletConnect, and the parent funds the jar from it.
- **Agent keys are parent-controlled.** When a parent pairs a child's device, the agent's key is created on that device and bound to the agent by the parent's wallet (the same signed binding `agentWallet` uses today). JellyBean never holds a family's keys or funds. An agent can only spend its own balance, under the rules on chain, and if a device is lost the parent pauses the agent or binds a new key in one transaction. When the agent's reasoning runs on our server, the server proposes each payment and the child's device signs it.

## 3. Money: a regulated stablecoin

- **Now:** test CCD.
- **Mainnet:** a protocol-level stablecoin (PLT) such as a EUR or USD token. The x402 package already settles PLT transfers, so the change is the asset in the payment requirements and a funded sponsor account for fees.

## 4. Contracts and addresses

- Agent Registry mainnet instance `10082,0` and the external key registry `10081,0` replace the testnet instances `12802,0` and `12801,0`.
- Our rule keys (`jb.*`) need no deployment: they are metadata on the registry token.

## 5. Shops

- Publish `@jellybean/guard` on npm with a hosted facilitator, so a shop adds one middleware call and an account.
- Refusal reports are already signed by the shop's account and rate limited. Add an allow-list or a small stake for shops that report at volume.
- Second chain: each demo agent's Ethereum key is bound to its registry identity (CIS-8) on testnet, and the guard applies the same rules to a shop paid in USDC on Ethereum Sepolia. Refusals on that route are recorded on Concordium, and one payment has settled end to end on testnet. Before mainnet: a real price source for converting a USDC price to the parent's CCD limit, and a retry queue for the Concordium record that follows a payment. See `docs/SECOND-CHAIN.md`.

## 6. Data and children's privacy

- A child is a first name, a bean avatar and an age band. No photos, birthdates, surnames or locations are collected.
- Nothing personal goes on chain. Account history on a public chain is visible to anyone who knows the account, and parents are told this at setup.
- Before launch: a review against COPPA (US) and the UK Children's Code / GDPR-K, verifiable parental consent tied to the 18+ proof, data deletion on request, and a safety review of the agent's conversations with children.

### Children on a shared device

- **Now:** each child has an optional four-digit PIN that the parent sets, changes or removes on the agent's page. At "Who's here?" the child picks their bean and types it. The device is then in child mode: it opens only that child's pages, the server refuses calls for a sibling or for any parent action, and the parent pages stay closed until someone leaves child mode with the family passcode.
- **Limits:** a child with no PIN is open to anyone on the device. A changed PIN applies at the next sign-in; a session already open lasts up to twelve hours. With no family passcode set (local development) leaving child mode is not locked.
- **Mainnet:** the parent's wallet replaces the family passcode, and a child's device is paired once by the parent (a passkey on the device) so the PIN is a second factor, not the only one.

## 7. Operations

- Replace the JSON files with Postgres and an indexer that follows the chain, so the timeline does not depend on a public history service.
- Monitoring on the sponsor account balance and on refusal volume per shop.
- An incident path: a parent can pause in one tap today; add a platform-level freeze for a compromised agent key.

## Order of work

1. Parent-controlled agent keys through device pairing, and the demo family's custody removed on mainnet.
2. Postgres and the indexer.
3. Stablecoin payments on testnet, then mainnet with a small pilot group.
4. Guard on npm with the hosted facilitator.
5. Second chain: add the price source and the retry queue.
