# JellyBean — build plan

Concordium Trusted Agents Hackathon. Submission closes **9 December 2026, 23:59 UTC**.
Needs: public repo, demo video (max 3 min), CCDExplorer link, short go-live plan, running on Concordium testnet.

## 1. What we are building

The accountability layer for children's AI agents. A verified adult stands behind every agent a child uses.

- The parent proves 18+ once (Verify & Access, no birthdate revealed).
- The parent registers each child's agent in the Concordium Agent Registry and writes its rules on chain.
- Each agent has its own account, topped up weekly. The balance is the budget.
- The agent teaches, earns from lessons and tasks, and spends by x402 with sponsored fees.
- Any merchant reads the badge and rules from the chain, then accepts or refuses.
- Every payment and refusal leaves an on-chain record the parent can read.
- Second chain: an agent that pays from an Ethereum Sepolia wallet still carries the same parent-backed Concordium identity.

## 2. What is verified and what is not

| Item | Status | Source |
|---|---|---|
| 18+ proof on testnet | Verified in docs (tutorial plus live testnet demo) | Verify & Access tutorial |
| One account owning many agents | Verified (explainer says 2,000 per account) | Agent Registry explainer |
| On-chain key-value metadata per agent, owner-writable | Verified in docs | CIS-8004 docs |
| Public badge check endpoint | Verified in docs | Badge docs |
| x402 on testnet with test CCD, own facilitator sponsoring fees | Verified in package README and two hackathon entries | `@x402/concordium` |
| x402 payment carrying a memo | **Proven on testnet (2 Dec).** Own payload builder, stock facilitator, fee sponsored. | Spike 1 |
| Payer must be a plain account with its own key | Verified in README | `@x402/concordium` |
| Testnet registry address `12802,0` | **Confirmed** by the registry service; agent 1628 registered with rules, paused and unpaused | Spike 2 |
| Age proof bound to the proving account | Not stated in docs | Spike 3 |
| How the agent's account is created and bound as `agentWallet` | **Proven on testnet.** Accounts derive from the platform identity; the agent key signs a wallet proof, the parent submits it. | Spike 4 |
| Cross-chain key binding (CIS-8) on testnet | **Proven on testnet.** Both demo agents have an Ethereum key bound at `12801,0` and referenced from their registry record. | Spike 5, `docs/SECOND-CHAIN.md` |
| x402 on Ethereum Sepolia | Built with USDC and our own facilitator. Refusals run live; **no payment has settled** (the agents hold no test USDC). | `docs/SECOND-CHAIN.md` |
| Recording a refusal with a data-only transaction | **Proven on testnet.** | Spike 1 |

## 3. Architecture

TypeScript monorepo (pnpm workspaces).

```
apps/
  web/               Next.js: parent dashboard, child view, family shop UI
  api/               JellyBean backend: families, lessons, goals, treasury, facilitator
  merchant-outside/  Independent shop. Own wallet. No access to JellyBean's database.
  agent/             Child agent runtime (Claude with tools)
packages/
  guard/             Merchant middleware: badge + rules check, then x402
  concordium/        Registry client, memo-carrying x402 client, audit writer
  evm/               Sepolia wallet binding and x402 EVM client
  shared/            Types, memo schema, policy schema
infra/
  verifier/          Concordium verifier service (Docker)
```

### On chain (source of truth)

- **Parent account**: owns the agent tokens, signs every rule change in their wallet.
- **Agent token** (registry): one per child agent. Metadata keys:
  - `agentWallet`: the agent's paying account (reserved key)
  - `jb.ageBand`: e.g. `8-12`
  - `jb.maxPerPurchase`: cap in smallest units
  - `jb.paused`: `0` or `1`
  - `jb.adultProof`: reference to the age proof's audit anchor transaction
- **Agent account**: holds the allowance, signs x402 payments. Never holds more than the budget.
- **Family treasury account**: parent funds it; it pays weekly allowances and lesson rewards.
- **Goal accounts**: one per shared savings goal.
- **Audit records**: memo on each payment; a data-only transaction for each refusal.

### Off chain (Postgres)

Families, child profiles (first name and avatar only), lesson content and progress, shop catalogue, goal definitions, and a cache of chain events for the dashboard. Nothing here is needed for a merchant to make a decision.

### Memo schema (max 256 bytes, no personal data)

```
{ v: 1, t: "buy" | "earn" | "allowance" | "goal" | "refused",
  a: <agent token id>, i: <item or lesson id>, r: <reason code, refusals only>,
  x: <external tx hash, for Sepolia payments> }
```

## 4. Core flows

1. **Parent onboarding**: connect wallet → verifier issues an 18+ request → wallet proves → verifier anchors the audit record → API stores the anchor reference against the parent's account.
2. **Create child agent**: API creates the agent account → parent signs `register` (with Agent Card URL and hash) → parent signs `setAgentWallet` and `setMetadata` with the rules → agent shows as Active with a badge.
3. **Allowance**: parent funds the treasury once → weekly job transfers the allowance to each agent account with an `allowance` memo.
4. **Earn**: child completes a lesson with the agent → API pays the reward from the treasury with an `earn` memo.
5. **Spend**: agent requests an item → merchant's guard checks badge, Active, card hash, payer equals `agentWallet`, not paused, price within cap, age band meets the item's gate → returns 402 → agent pays with memo → facilitator sponsors and settles → item delivered.
6. **Refusal**: any guard check fails → merchant returns a refusal with a reason code → audit writer anchors a `refused` record.
7. **Shared goal**: family members and agents pay a goal endpoint by x402 with a `goal` memo → goal account pays out when the target is reached.
8. **Parent controls**: change cap, age band or pause by signing `setMetadata`; remove an agent with `revoke`.
9. **Dashboard**: reads agent account history from chain, decodes memos, shows a timeline per child.

## 5. The child agent

- Runtime: Claude via the Anthropic SDK (`claude-haiku-5-5` for chat turns, upgrade if lesson quality needs it).
- Tools: `get_balance`, `list_shop`, `buy_item`, `start_lesson`, `submit_answer`, `contribute_to_goal`.
- The agent cannot read or change its rules. It only finds out by being refused, and explains the refusal to the child.
- Keys: agent account keys are held by the API, encrypted at rest. This is custodial; say so in the go-live plan.

## 6. Second chain: Ethereum Sepolia

Goal: show that the parent-backed identity follows an agent that pays on another chain.

- The agent gets an Ethereum key as well.
- Bind that key to the parent's Concordium account (CIS-8 binding: Ethereum personal-sign, then a Concordium transaction), or set it as `agentWallet` with an EIP-712 proof.
- `merchant-outside` exposes a second priced route settled on Sepolia in test USDC.
- The same guard runs: it resolves the badge on Concordium, checks the payer's Ethereum address against the bound wallet, applies the same rules.
- The Sepolia payment has no memo, so the audit writer anchors a record on Concordium carrying the Sepolia transaction hash.

**Cut line**: if Spike 5 shows the binding contract is missing on testnet, the Sepolia agent is identified by a wallet address stored in `jb.` metadata instead, and the proper binding goes in the roadmap. If Sepolia x402 itself is blocked, fall back to Base Sepolia.

## 7. Spikes (do first, each is a throwaway script)

1. x402 test-CCD payment with a memo through our own facilitator; also a data-only audit transaction.
2. Register an agent on the testnet registry, set and read metadata, resolve it through the hosted check endpoint on testnet.
3. Run the Verify & Access tutorial locally; inspect the presentation to see whether it names the proving account.
4. Create an agent account programmatically and bind it with `setAgentWallet`.
5. Find the CIS-8 instance on testnet; make one x402 payment on Sepolia.

Each spike ends with a transaction link on CCDExplorer (or Etherscan) or a written reason it failed.

## 8. Schedule

| Day | Date | Work |
|---|---|---|
| 1 | Wed 2 – Thu 3 Dec | Repo scaffold, wallets and test CCD, spikes 1–4 |
| 2 | Fri 4 Dec | Parent onboarding, create-agent flow, guard package |
| 3 | Sat 5 Dec | Family shop, outside merchant, spend and refusal end to end |
| 4 | Sun 6 Dec | Agent runtime with lessons and earning, allowance job, dashboard timeline |
| 5 | Mon 7 Dec | Shared goals, pause and revoke, spike 5 and Sepolia flow |
| 6 | Tue 8 Dec | Deploy, polish, seed demo family, final office hours |
| 7 | Wed 9 Dec | Record video, write go-live plan, submit well before 23:59 UTC |

If time runs short, cut in this order: Sepolia, shared goals, more than one lesson. The core loop (flows 1, 2, 5, 6, 9) is never cut.

## 9. Demo script (3 minutes)

1. Problem in one line: kids' agents are about to spend money and nobody is accountable.
2. Parent proves 18+; no birthdate shown.
3. Parent creates an agent for a 10-year-old with a cap; show it in the registry.
4. Child does a lesson; agent earns; balance rises.
5. Agent buys a book from the outside merchant; show the transaction and memo on CCDExplorer.
6. Agent tries a 13+ item; refused; show the refusal record.
7. Parent pauses the agent; next purchase refused.
8. Same agent pays on Sepolia; same badge, same rules.
9. Dashboard timeline, then the mainnet path.

## 10. Go-live plan (for the submission)

- Mainnet registry and a regulated stablecoin instead of test CCD.
- Real identity providers (testnet identities are issued without document checks).
- Non-custodial or parent-held agent keys.
- Publish the guard as an npm package so any merchant can adopt it.
- Children's data: keep only a first name and age band; nothing personal on chain. Review against COPPA and GDPR-K before launch.
- Note for users: account history on a public chain is visible to anyone who knows the account.
