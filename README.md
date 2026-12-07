# JellyBean

A money agent for every child, with a verified adult accountable for it.

Built for the Concordium Trusted Agents hackathon. Runs on Concordium testnet.

## What it does

- A parent registers an agent for each child in the **Concordium Agent Registry** and writes its rules on chain: age band, limit per purchase, paused or active.
- Each agent has its own account. The balance is the child's budget.
- Agents pay by **x402** with a memo that says what the payment was for. Our facilitator sponsors the fee, and only for registered agent wallets.
- Any shop puts the **guard** in front of a priced route. It reads the badge and rules from the registry, then sells or refuses. A refusal is signed by the shop and recorded on the agent's own account.
- The parent sees every payment and every refusal in one timeline, each linked to CCDExplorer, and can pause an agent or change a rule with one transaction.

## What is on chain

| Thing | Where |
|---|---|
| Agent identity and owner | Agent Registry token (testnet contract `12802,0`) |
| Rules | Registry metadata: `jb.ageBand`, `jb.maxPerPurchase`, `jb.paused`, `jb.adultProof` |
| Agent's paying account | Registry `agentWallet`, bound with a proof signed by the agent's key |
| Payments, allowance, rewards | Transfers with a JSON memo on the agent's account |
| Refusals | Zero-amount memo transfers to the agent's account, reported by the shop with a signature |

Nothing personal is stored on chain. A child is a first name, a bean avatar and an age band, and only the age band is public.

## Repository

```
apps/
  api/               JellyBean API: x402 facilitator, refusal records, family, shop, lessons, goals
  merchant-outside/  An independent shop ("Kite & Pebble") that uses only the guard and the chain
  web/               Next.js app: landing, parent dashboard, child view, shop, badge check
packages/
  concordium/        Registry client, memo payments, timeline reader, account helpers
  guard/             Merchant middleware: badge and rule checks, then x402
scripts/             Testnet setup and the live end-to-end purchase check
```

## Run it

Needs Node 20+, pnpm 9, and a funded testnet wallet in `.secrets/` (created by the setup scripts).

```
pnpm install
pnpm identity      # once: creates a testnet identity
pnpm accounts      # once: creates and funds the parent, treasury, sponsor and shop accounts

pnpm merchant      # outside shop on :4021
pnpm api           # API on :4020
pnpm web           # web app on :3000
```

Open http://localhost:3000.

```
pnpm test                         # unit tests
pnpm tsx scripts/e2e-purchase.ts  # live check on testnet: buy, age gate, over limit, pause
```

Run like this, there is no sign-in: the API on :4020 answers anyone who can reach it, and it holds the
family's keys. That is fine on your own machine and nowhere else.

### On a shared or public address

Three environment variables lock it down (all are listed with the rest in [.env.example](.env.example)):

| Variable | Set on | What it does |
|---|---|---|
| `JB_API_KEY` | API and web | The API refuses every route without the key, except the ones shops and badge checkers call. The web app adds it on its server, so it never reaches the browser. |
| `JB_FAMILY_PASSCODE` | web | Everything except the landing page, badge check, merchant guide and the outside shop asks for this passcode at `/sign-in`. |
| `JB_SESSION_SECRET` | web | Signs the 12-hour session cookie. Required with the passcode. |

```
export JB_API_KEY=$(openssl rand -hex 32)
pnpm api
JB_FAMILY_PASSCODE='a long phrase' JB_SESSION_SECRET=$(openssl rand -hex 32) pnpm web
```

The passcode is one shared secret for a demo, not an account per person: everyone who has it can do
everything a parent can. The real sign-in is the parent's own wallet. `/sign-out` ends a session.

[docs/DEPLOY.md](docs/DEPLOY.md) has the steps for Vercel (web) and Railway (API and shop, from the `Dockerfile`), and the risks of
hosting custodial testnet keys.

## Honest limits of this build

- **Keys are custodial in the demo family.** There the API holds the parent, treasury and agent keys and signs for them, and the pages say so. A real family signs in with the parent's Concordium wallet, which signs the parent's transactions; the server still holds the jar's and the agents' keys. That path was checked by a script playing the wallet, not yet with the browser extension ([docs/FAMILIES.md](docs/FAMILIES.md)).
- **The 18+ proof is real, but no wallet made it.** Both demo agents carry an attestation backed by a zero-knowledge "over 18" proof that Concordium's verifier service checked and anchored. A script holding the test parent's keys made that proof (`infra/verifier/dev-prove.ts`). The onboarding page asks the parent's own wallet for the same proof, but nobody has completed it in the wallet yet. Testnet identities are issued without document checks.
- **Paying on a second chain has run once.** An Ethereum key is linked to each agent, and one purchase has settled in USDC on Ethereum Sepolia under the parent's rules, with its record on Concordium ([payment](https://sepolia.etherscan.io/tx/0xe9efa7d7c40b78b39c407a49f846d5e4f960205194a23dbc9181b86f86c8c334), [record](https://ccdexplorer.io/testnet/transaction/d26f638e3ec27d68c08970dc4a56d8ba6b59fcc0644f72389a3ac0bc1687733b)). The price conversion is a fixed demo rate and our own facilitator settles it. See [docs/SECOND-CHAIN.md](docs/SECOND-CHAIN.md).
- **Test CCD, not a stablecoin.** Testnet stablecoins are issued by request.
- **No database.** Family state lives in JSON files next to the dev keys.

See [docs/GO-LIVE.md](docs/GO-LIVE.md) for the route to mainnet and [PLAN.md](PLAN.md) for the build plan.
