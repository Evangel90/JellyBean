# Demo script (3 minutes)

The video has to show a working end-to-end flow and deep use of Concordium identity, the Agent Registry and payments.
Every step below is something the build does today on testnet, except where marked.

## Before recording

1. Start the three servers: `pnpm merchant`, `pnpm api`, `pnpm web`. Open http://localhost:3000.
2. Top up Maya's agent to about 5 CCD from her agent page, so two purchases fit.
3. Check Maya's agent is active (not paused) and that at least one lesson is still to do.
4. Open CCDExplorer in a second tab: https://ccdexplorer.io/testnet/account/4dpPfYsHApew3epYxJNdfPAnDJPgEAwnG3baWwouipvEV41obC (Maya's agent account).
5. Use light mode and a 1440 px window for the parent, and a phone-sized window for the child.

## Script

| Time | Screen | Say | Do |
|---|---|---|---|
| 0:00 | Landing `/` | Children's AI agents are about to spend money, and a shop cannot tell who is accountable. JellyBean puts a verified adult behind every agent. | Scroll to "Be the shop" and click the three items to show sold, age limit, over limit. |
| 0:25 | Family home `/parent` | A parent owns each child's agent in the Concordium Agent Registry. | Point at the two children, balances, treasury. |
| 0:40 | Agent page `/parent/agents/1628` | The rules live on the agent's registry record: age band and limit per purchase. Each change is a transaction. | Show the rules, the badge QR and "See what shops see". |
| 0:55 | Badge check `/check?badge=…` | Any shop can read this. No name, no birthdate, only what it needs to decide. | Show status, band, limit. |
| 1:05 | Child, phone width `/kid` | The child talks to their agent, learns and earns. | Open a lesson, finish it, show the jar go up. |
| 1:30 | Child shop `/kid/shop` | The agent pays by x402. Our facilitator sponsors the fee, and only for registered agent wallets. | Buy a cheap item. Show the receipt. |
| 1:45 | CCDExplorer | The payment carries a memo saying which agent bought what. | Open the payment from the receipt link and show the memo. |
| 1:55 | Outside shop `/store` | This is an independent shop. It knows nothing about the family; it only reads the chain. | Try the 13+ game with agent 1628. Refused: age limit. Open the refusal record. |
| 2:15 | Agent page | A parent can stop everything with one transaction. | Pause. Try to buy again in the shop: refused, paused. Resume. |
| 2:30 | Timeline `/parent/timeline` | Every yes and every no is on the agent's own account, signed by the shop that refused. | Filter to "Refused", select one, open its explorer link. |
| 2:45 | Goals or treasury | Allowance, lesson rewards and shared goals all move on chain with the same memo format. | One glance at `/parent/treasury`. |
| 2:52 | Landing footer or README | Route to mainnet: the parent's wallet signs, the 18+ proof is checked by shops, a regulated stablecoin replaces test CCD. | End on the go-live list. |

## Links to put in the submission

- Repository: (public URL)
- CCDExplorer: Maya's agent account above, and the Agent Registry token 1628.
- Go-live plan: `docs/GO-LIVE.md`.

## What not to claim

- The 18+ proof on chain is real and was checked by Concordium's verifier service, but a script holding the test parent's keys made it. Say that. The wallet flow is connected; do not say a wallet did it unless you have run it in the wallet.
- Do not say the chat is AI unless `ANTHROPIC_API_KEY` is set and the screen no longer shows "simple mode".
- Second chain: one USDC purchase by Pip has settled on Ethereum Sepolia and shows in the timeline (links in `docs/SECOND-CHAIN.md`). Say it works on testnet with our own facilitator and a fixed demo exchange rate; do not call it production-ready. The deployed site has its own facilitator, which needs Sepolia ETH before it can do the same.
- Keys are custodial in the demo family. A real family's parent signs in their own wallet; the server still holds agent keys. Say so if asked.
