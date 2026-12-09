# JellyBean

A money agent for every child, with a verified adult accountable for it.

Built for the Concordium Trusted Agents hackathon. Runs on Concordium testnet.

- **Live app:** https://usejellybean.vercel.app
- **Pitch deck:** [Google Slides](https://docs.google.com/presentation/d/1ojD-D9eRyz6HNNlG_mVT42lBoLebcR958AJsO9PWmbk/edit?usp=sharing)
- **Path to mainnet:** [docs/GO-LIVE.md](docs/GO-LIVE.md)

## Why it matters

Children already use AI every day, and AI agents are starting to buy things. A child's agent will need money, and a shop needs to know who is accountable for it before it sells. JellyBean puts a verified adult behind every child's agent, writes that adult's rules on chain where any shop can read them, and turns every purchase into a money lesson the parent can see.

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

## On chain, with links

Everything below is on Concordium testnet and opens in CCDExplorer. Open a transaction to read its memo.

If you open one link, open [the refusal from the demo video](https://ccdexplorer.io/testnet/transaction/560d4298fb4ea70135200fb34191f6d65f67be760e61dae5d81ca6dd272c1e4b): the Family shop refused Maya's agent a comic for ages 13 and up, and the record is a zero-CCD transfer on her agent's account with the memo `{"t":"refused","a":"1628","i":"comic-13","r":"age_gate","m":"<shop>"}`.

### The agents

| Agent | Registry token | Paying account | Registered |
|---|---|---|---|
| 1628, Maya's agent "Bean" (ages 8 to 12) | [token 1628](https://ccdexplorer.io/testnet/token/12802/0/5c06000000000000) | [4dpPfYsH…](https://ccdexplorer.io/testnet/account/4dpPfYsHApew3epYxJNdfPAnDJPgEAwnG3baWwouipvEV41obC) | [b897cfbb…](https://ccdexplorer.io/testnet/transaction/b897cfbb28c25f2ed131a41d3f21f870e4ea13b0ac9e6912cd6926f67e12d110) |
| 1645, Leo's agent "Pip" | [token 1645](https://ccdexplorer.io/testnet/token/12802/0/6d06000000000000) | [4pMxefed…](https://ccdexplorer.io/testnet/account/4pMxefedDeZ4iMBeEE4KM2Q8NduJFKdF3kcwyCiUdDx97zaLc8) | [5acffb67…](https://ccdexplorer.io/testnet/transaction/5acffb67067cecc061618885208a9250e2cf4773fcd25835dab5c33f6bf61f84) |

Both tokens are in Concordium's shared Agent Registry (contract `12802,0`), not a contract of ours.

### The other accounts

| Role | Account |
|---|---|
| Parent (owns both agents and signs every rule change) | [3EcgTXLD…](https://ccdexplorer.io/testnet/account/3EcgTXLDjBFZqMjwFHAMFijNdzyTsykNXZn8H5mNhsVgc8Wsm6) |
| Family treasury (pays allowance and lesson rewards) | [4S9DjnQ5…](https://ccdexplorer.io/testnet/account/4S9DjnQ5nt33uzUNqoAezD42z4oRR4KQ82cGYHJBMmSBZqx8Mz) |
| Family shop | [3ficQNxA…](https://ccdexplorer.io/testnet/account/3ficQNxAnDnQu6sLojSLSP2pjHT6ekRBFDFncvRnhUPa7ARKrk) |
| Kite & Pebble (the outside shop) | [4WjH8FnR…](https://ccdexplorer.io/testnet/account/4WjH8FnRjQgFRrzw45akx3XxtBAnD3x49574HB3yM5EZTvrifB) |
| Refusal recorder (sends the zero-CCD refusal records) | [4AJ4fe7i…](https://ccdexplorer.io/testnet/account/4AJ4fe7iGf2usk8r2msFUQ7fb53uPt6LfEWhabs6kQEmtXoLyC) |

### Money that moved

| What | Transaction | Memo |
|---|---|---|
| Purchase in the Family shop (the story book in the demo video, 1 CCD) | [d35a6ec8…](https://ccdexplorer.io/testnet/transaction/d35a6ec884907169824ea787210a0127b34739bf98b51d936cc0a5c0a848179d) | `{"t":"buy","a":"1628","i":"story-book"}` |
| Purchase from the outside shop, Kite & Pebble (seed bombs, 0.8 CCD) | [7abc7afe…](https://ccdexplorer.io/testnet/transaction/7abc7afe4cf51ecc33e458fdc1d9169c18c8c5e44469a48740005366721b1a64) | `{"t":"buy","a":"1628","i":"seeds-001"}` |
| Allowance from the treasury (5 CCD) | [5200d21f…](https://ccdexplorer.io/testnet/transaction/5200d21f783acf6621c243a687c2b4f2814129e616d5e60d7e432f5344514cfe) | `{"t":"allowance","a":"1628"}` |
| Reward for finishing a lesson (0.5 CCD) | [b2d4bb38…](https://ccdexplorer.io/testnet/transaction/b2d4bb385ffaea01e9ccd3a6494e58101d82a3954687a6222e5d66be80e33a70) | `{"t":"earn","a":"1628","i":"needs-wants"}` |
| Saving toward a shared family goal (0.5 CCD) | [652f8f57…](https://ccdexplorer.io/testnet/transaction/652f8f5708479693e258f9fc2209aaaa7967a59077ede41a4fa2427c829a06da) | `{"t":"goal","a":"1628","i":"family-trip-to-the-z-d0a6"}` |
| Purchase paid in USDC on Ethereum Sepolia, recorded on Concordium | [record d26f638e…](https://ccdexplorer.io/testnet/transaction/d26f638e3ec27d68c08970dc4a56d8ba6b59fcc0644f72389a3ac0bc1687733b), [payment on Sepolia](https://sepolia.etherscan.io/tx/0xe9efa7d7c40b78b39c407a49f846d5e4f960205194a23dbc9181b86f86c8c334) | see [docs/SECOND-CHAIN.md](docs/SECOND-CHAIN.md) |

### Refusals

Each is a zero-CCD transfer to the agent's account. The memo names the agent, the item, the reason and the shop.

| Reason | What happened | Transaction |
|---|---|---|
| `age_gate` | Maya's agent (ages 8 to 12) tried a comic for 13 and up (the demo video) | [560d4298…](https://ccdexplorer.io/testnet/transaction/560d4298fb4ea70135200fb34191f6d65f67be760e61dae5d81ca6dd272c1e4b) |
| `over_cap` | A games console over the agent's limit per purchase | [a8a6947b…](https://ccdexplorer.io/testnet/transaction/a8a6947b98f1f0e490fd48c892510403f0a1065d79bc10b75bd0d1689d0cb550) |
| `paused` | The parent had paused the agent | [1b009aa2…](https://ccdexplorer.io/testnet/transaction/1b009aa2cb845cf375c5a9deeb36583b9db5cf17cd037c2f9b2f4c7664586b65) |
| `no_adult_proof` | Leo's agent before its 18+ proof was on record | [40f47516…](https://ccdexplorer.io/testnet/transaction/40f47516357e51fe663385a7e479e26b6ffd1f47f86c30ec2267104b1ede5d4a) |
| `payment_invalid` | Kite & Pebble rejected a payment it could not accept | [cf6b0847…](https://ccdexplorer.io/testnet/transaction/cf6b0847c72892f4d2df40e7ac6a313e31dbfe9d0b7a2de80488ddb9157547f8) |

### Parent controls

Each is a registry transaction signed by the parent's account. The full list for one agent comes from the registry service's `agent_history` tool.

| What | Transaction |
|---|---|
| Pause Maya's agent (`jb.paused` = 1) | [f32d1d88…](https://ccdexplorer.io/testnet/transaction/f32d1d88e2eccf16ea6bc45b832ea1a96ca92f2414140d7783f7a1e52228274c) |
| Resume it (`jb.paused` = 0) | [deaa1051…](https://ccdexplorer.io/testnet/transaction/deaa10519b197675455cb075591952089978db5d9e5981a459034c4a309b9418) |
| Change the limit per purchase (`jb.maxPerPurchase` = 1 CCD) | [71d77ae1…](https://ccdexplorer.io/testnet/transaction/71d77ae15aa842239222f94fcf09bdc93550025f10b745f99688d3db7da4d856) |
| Put the 18+ proof on the agent's record (`jb.adultProof`) | [86250d48…](https://ccdexplorer.io/testnet/transaction/86250d4885d0bba10309417547d2490a03782a787cbb1f0ff31baae54c7d6e94) |
| The verifier service anchoring an 18+ proof request | [1b0301a3…](https://ccdexplorer.io/testnet/transaction/1b0301a33d54efc5dd22050f944397cd014a1d13a625cb7107b9ae1ec3bcd1c3) |
| Link an Ethereum key to Maya's agent | [75e5f715…](https://ccdexplorer.io/testnet/transaction/75e5f715a72db681ef90b3d73013e4dbb4a777a12f74adc06dd67ef62164daa6) |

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

## Where it stands

- **Real wallet, real proof.** A parent has signed in with the Concordium browser wallet and completed the zero-knowledge "over 18" proof on testnet. Concordium's verifier service checks the proof, and our verifier writes an attestation on chain that shops trust.
- **Real families and a demo family.** A real family signs in with the parent's wallet, which signs every registry call; the server never has the parent's key ([docs/FAMILIES.md](docs/FAMILIES.md)). The demo family behind "Try the demo" is run by the server so anyone can try the product without a wallet.
- **Paying on a second chain.** An Ethereum key is linked to each agent, and a purchase has settled in USDC on Ethereum Sepolia under the parent's rules, with its record on Concordium ([payment](https://sepolia.etherscan.io/tx/0xe9efa7d7c40b78b39c407a49f846d5e4f960205194a23dbc9181b86f86c8c334), [record](https://ccdexplorer.io/testnet/transaction/d26f638e3ec27d68c08970dc4a56d8ba6b59fcc0644f72389a3ac0bc1687733b)). See [docs/SECOND-CHAIN.md](docs/SECOND-CHAIN.md).

## Path to mainnet

- **Parent-controlled agent keys.** When a parent pairs a child's device, the agent's key is created on that device and bound to the agent by the parent's wallet. JellyBean never holds a family's keys or funds. If a device is lost, the parent pauses the agent or binds a new key in one transaction.
- **Production infrastructure.** Postgres and a chain indexer in place of the JSON state files, and monitoring for the sponsor account and shop activity.
- **Real money.** A protocol-level stablecoin on Concordium in place of test CCD, and the mainnet Agent Registry. Our x402 integration already supports it.
- **Shops.** The guard on npm with a hosted facilitator, so a shop accepts child agents with one middleware call.
- **Child safety.** A COPPA and UK Children's Code review. A child is only a first name, an avatar and an age band, and nothing personal goes on chain.
- **First users.** A testnet beta with families from the Concordium community, then two or three partner shops selling kids' digital goods, then an invite-only mainnet pilot with capped balances.

The full plan is in [docs/GO-LIVE.md](docs/GO-LIVE.md).
