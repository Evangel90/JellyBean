# Go-live plan

What it takes to move JellyBean from the testnet build to real families on Concordium mainnet.

## 1. Identity: a real adult behind every agent

- **Now:** the guard supports `requireAdultProof` and the rule key `jb.adultProof` exists, but the proof flow is not connected.
- **Mainnet:** the parent proves "over 18" with Concordium Verify & Access from their own wallet. Our verifier account writes a record on chain naming the parent's account, and the guard accepts the rule only if it points to a record from a trusted verifier that names the agent's owner. A parent cannot forge it by writing metadata themselves.
- Testnet identities are issued without document checks. Mainnet identities come from licensed identity providers, so the proof means something.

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
