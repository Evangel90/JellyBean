# Go-live plan

What it takes to move JellyBean from the testnet build to real families on Concordium mainnet.

## 1. Identity: a real adult behind every agent

- **How it works:** the parent proves "over 18" once with Concordium Verify & Access. Our verifier account then writes one record on chain (an attestation) that names the parent's account and the audit anchor of the proof. Each agent's `jb.adultProof` rule points to that record. A shop's guard follows the pointer and accepts it only if a verifier it trusts sent the record and the record names the agent's current owner. A parent cannot forge it by writing the rule themselves, copying another family's value, or keeping it after the agent changes hands.
- **Built and running on testnet:** the attestation, the guard's check (`requireAdultProof`, `trustedVerifiers`), the badge page's "verified adult" using the same check, the API routes (`/proof/status`, `/proof/apply`), Concordium's verifier service in Docker (`infra/verifier`), and the request and verify routes for the real proof (`/proof/request`, `/proof/verify`).
- **Not connected:** the parent's wallet. The request is created and anchored by the live verifier service, and a proof made from the parent account's credential has been checked against the chain, but no wallet is wired to the page and the full run through the service has not been made. `infra/verifier/README.md` lists exactly what has been run.
- **The proof is tied to the account.** We ask for a proof from the account's own credential, not from the identity alone. The proof names that credential, the chain says which account it belongs to, and we attest only if it is the parent's account. (The tutorial's default, an identity-only proof, names no account.) Still to confirm: that the Concordium ID wallet offers this kind of proof.
- **Testing shortcut, to remove:** a development build can write an attestation with no proof. It is marked `dev-simulated` on chain and shown as "simulated" on every screen. Shops accept it only when `ALLOW_SIMULATED_PROOF` is not `0`; that is the default today so the demo can run. **Mainnet: set `ALLOW_SIMULATED_PROOF=0` on the API and every shop, set `REQUIRE_ADULT_PROOF=1`, and run with the dev signer off (which removes `/proof/dev-attest`).**
- **Mainnet:** identities come from licensed identity providers, so "over 18" rests on a checked document; testnet identities are issued without checks. The verifier key moves to a key service, the service's anchor account is separated from the attestation account, and attestations get an expiry or a way to withdraw one (today a shop can only stop trusting a whole verifier).

## 2. Keys: the parent signs, we don't

- **Now:** the API holds the parent, treasury and agent keys (custodial, development only).
- **Mainnet:** every rule change, pause, top-up and revoke is signed in the parent's wallet (Concordium Wallet for Web or mobile via WalletConnect). The agent's key lives in a managed key service with spending bounded by the account balance, and the roadmap moves it to a parent-held or threshold key.

## 3. Money: a regulated stablecoin

- **Now:** test CCD.
- **Mainnet:** a protocol-level stablecoin (PLT) such as a EUR or USD token. The x402 package already settles PLT transfers, so the change is the asset in the payment requirements and a funded sponsor account for fees.

## 4. Contracts and addresses

- Agent Registry mainnet instance `10082,0` and the external key registry `10081,0` replace the testnet instances `12802,0` and `12801,0`.
- Our rule keys (`jb.*`) need no deployment: they are metadata on the registry token.

## 5. Shops

- Publish `@jellybean/guard` on npm with a hosted facilitator, so a shop adds one middleware call and an account.
- Refusal reports are already signed by the shop's account and rate limited. Add an allow-list or a small stake for shops that report at volume.
- Second chain: bind the agent's Ethereum key to the same registry identity (CIS-8) so a shop on an EVM chain applies the same rules. Not built yet; the registry supports it.

## 6. Data and children's privacy

- A child is a first name, a bean avatar and an age band. No photos, birthdates, surnames or locations are collected.
- Nothing personal goes on chain. Account history on a public chain is visible to anyone who knows the account, and parents are told this at setup.
- Before launch: a review against COPPA (US) and the UK Children's Code / GDPR-K, verifiable parental consent tied to the 18+ proof, data deletion on request, and a safety review of the agent's conversations with children.

## 7. Operations

- Replace the JSON files with Postgres and an indexer that follows the chain, so the timeline does not depend on a public history service.
- Monitoring on the sponsor account balance and on refusal volume per shop.
- An incident path: a parent can pause in one tap today; add a platform-level freeze for a compromised agent key.

## Order of work

1. Wallet signing and the 18+ proof (removes custody and makes the central claim true).
2. Postgres and the indexer.
3. Stablecoin payments on testnet, then mainnet with a small pilot group.
4. Guard on npm with the hosted facilitator.
5. Second chain.
