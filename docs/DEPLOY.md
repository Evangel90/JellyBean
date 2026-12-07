# Putting JellyBean on a public URL (Vercel and Railway)

Status: **deployed on 7 Dec 2026.**

| Piece | Where | Address |
|---|---|---|
| Web app | Vercel project `jellybean` (root directory `apps/web`) | https://usejellybean.vercel.app (`jellybean-blue.vercel.app` redirects here; `jellybean.vercel.app` belongs to someone else) |
| API and outside shop | Railway project `jellybean`, one service `jellybean-api` with `JB_SERVICE=all`, volume `jellybean-api-volume` at `/app/.secrets` | https://jellybean-api-production.up.railway.app |

The live deploy runs the API and the shop in **one** Railway service (`JB_SERVICE=all`) instead of the two
the steps below describe: it needs half the resources and no private networking. The shop shares the API's
volume, so `JB_WALLET_JSON_B64` and `JB_STATE_SEED_B64` were removed after the first start. Railway (the
`jellybean` project) is on a different Railway account from the earlier `behest` projects, because the
free plan would not provision a third project.

Checked from outside after the deploy: `/health` 200, `/family` 401 without the key, the web app's `/`
and `/api/health` 200, `/api/family` 401 signed out, `/parent` 307 to sign-in; signing in with the
passcode sets `jb_session` HTTP-only and `Secure`, after which `/parent` and `/api/family` answer 200. A
restart found every file on the volume and left it alone. `/badge/0` reads from Concordium testnet, so
outbound gRPC works from Railway.

Why two hosts: the API and the outside shop are long-running servers that keep state on disk and in
memory, which Vercel's functions cannot do, so they run on Railway from the `Dockerfile` at the repo root.

## What is exposed and what protects it

| Piece | Host | Reachable from | Protection |
|---|---|---|---|
| Web app (`apps/web`) | Vercel | the internet | Public pages are open. Everything else needs the family passcode. |
| API (`jellybean-api`) | Railway, with a volume | the internet (Vercel has to reach it) | `JB_API_KEY` on every route except the shop-facing ones. |
| Outside shop (`jellybean-shop`) | Railway | Railway's private network only | None needed: it holds a catalogue and sells by x402. |

Three settings do the work. Set all three on a public host.

- **`JB_API_KEY`** (web and API, same value). The API refuses every route without it except
  `GET /health`, `GET /badge/:id`, `/facilitator/*`, `GET /familyshop/items`, `GET /familyshop/items/:id`
  and `GET /shops/*/items`. The web app adds the key on its server; the browser never sees it.
  The API has a public address here, so this key is what stands between the internet and the family's
  keys. On its own it only stops direct calls: the web app still forwards for anyone.
- **`JB_FAMILY_PASSCODE`** (web). With it set, only `/`, `/check`, `/merchants`, `/store`,
  `/store/product`, `/sign-in` and the API paths `/api/badge/*`, `/api/shops/*/items`, `/api/health`
  are open. Everything else needs a session from `/sign-in`.
- **`JB_SESSION_SECRET`** (web). Signs the session cookie (HMAC-SHA256). If the passcode is set and
  this is missing, nobody can sign in: the app fails closed.

The session is a cookie named `jb_session`: HTTP-only, SameSite=Lax, `Secure` when the visitor came
over HTTPS, valid for 12 hours. Changing the passcode or the secret signs everyone out. Wrong
passcodes are limited to 5 per visitor address and 40 in total per 10 minutes, counted in the web
server's memory (on Vercel that is per function instance, so the limit is looser than it reads). `/sign-out` ends the session.

**This is one shared passcode for a demo, not per-person accounts.** Everyone who knows it can do
everything a parent can. The real sign-in is the parent's own wallet (see `docs/GO-LIVE.md`).

## What the API needs from the host

The API and the shop read their keys from `<repo root>/.secrets/wallet.json` (one seed phrase; every
account is derived from it, see `packages/concordium/src/wallet.ts`). The API also **writes** there:
new agent accounts are added to `wallet.json`, and each feature keeps its state in a JSON file beside it
(`family.json`, `allowance.json`, `goals.json`, `lessons.json`, `familyshop.json`, `create-jobs.json`,
and others). There is no database.

So a deploy needs:

1. **A volume mounted at `<repo root>/.secrets`** on the API service. In the image the repo root is
   `/app`, so the mount path is `/app/.secrets`. Without it, every deploy or restart forgets the agents
   created since the last one, and their keys.
2. **The wallet on that volume.** `scripts/seed-secrets.mjs` runs before the API starts and writes
   `wallet.json` from `JB_WALLET_JSON_B64` when the file is not there yet. It never overwrites.
3. **The rest of today's demo state**, packed into `JB_STATE_SEED_B64` (below): the children's names and
   avatars, shop items, goals, and `evm-keys.json`. That last file holds the agents' Ethereum keys and the
   facilitator's key, whose address holds the Sepolia ETH that pays gas. Without the state the on-chain
   agents still exist, but the app has no profiles for them and makes a new, unfunded facilitator, so
   nothing can be paid in USDC until that new address is sent Sepolia ETH. The pack does not include
   `.secrets/families/` (real families that signed in with a wallet on this machine).
4. **The shop needs the wallet too** (it signs refusal reports as `merchantOutside`). It has no volume:
   the seed script rewrites `wallet.json` from the same variable on every start. Give it
   `MERCHANT_EVM_ADDRESS` as well, or it makes a new Ethereum address to be paid at on every start.
5. **`NODE_ENV` must not be `production` on the API.** The routes that sign for the family switch
   themselves off in production (`devSigner` in `apps/api/src/shared.ts` and `create.ts`). The
   `Dockerfile` sets `NODE_ENV=development` for that reason. The web app is a normal production build.

## The image

One image serves both Railway services. `scripts/start-hosted.sh` runs `scripts/seed-secrets.mjs` and
then starts whichever service `JB_SERVICE` names:

| `JB_SERVICE` | Runs |
|---|---|
| `api` (default) | the API on `$PORT` |
| `shop` | the outside shop on `$PORT` |
| `all` | both in one container, the shop on 4021 and the API on `$PORT`, over localhost. A fallback if the private network gives trouble; the shop then shares the API's volume. |

## Steps

1. On your machine, make the values. Do not paste them anywhere but the hosts' variable fields.
   ```
   openssl rand -hex 32                      # JB_API_KEY
   openssl rand -hex 32                      # JB_SESSION_SECRET
   base64 < .secrets/wallet.json | tr -d '\n' > /tmp/jb-wallet.b64        # JB_WALLET_JSON_B64
   node scripts/seed-secrets.mjs pack /tmp/jb-state.b64                   # JB_STATE_SEED_B64
   ```
   Choose `JB_FAMILY_PASSCODE`: a phrase of four or more words. The limit on wrong tries slows guessing;
   it does not make a short code safe.

2. **Railway: the project and two services** (from the repo root, with the CLI signed in).
   ```
   railway init --name jellybean
   railway add --service jellybean-api
   railway add --service jellybean-shop
   ```

3. **Railway: variables.** `${{…}}` is Railway's reference to another service's value.

   | Service | Variable | Value |
   |---|---|---|
   | both | `JB_WALLET_JSON_B64` | contents of `/tmp/jb-wallet.b64` |
   | api | `JB_SERVICE` | `api` |
   | api | `PORT` | `4020` |
   | api | `JB_API_KEY` | from step 1 |
   | api | `JB_STATE_SEED_B64` | contents of `/tmp/jb-state.b64` |
   | api | `OUTSIDE_MERCHANT_URL` | `http://${{jellybean-shop.RAILWAY_PRIVATE_DOMAIN}}:4021` |
   | api | `PUBLIC_APP_URL` | the Vercel address, once known |
   | api | `ANTHROPIC_API_KEY`, `GEMINI_API_KEY` | optional: the child's chat |
   | shop | `JB_SERVICE` | `shop` |
   | shop | `PORT` | `4021` |
   | shop | `FACILITATOR_URL` | `http://${{jellybean-api.RAILWAY_PRIVATE_DOMAIN}}:4020/facilitator` |
   | shop | `MERCHANT_EVM_ADDRESS` | `services.merchantOutside.address` in `.secrets/evm-keys.json` (an address, not a secret) |

   Long values go in through stdin so they stay out of the shell history:
   ```
   railway variable set JB_WALLET_JSON_B64 --stdin -s jellybean-api --skip-deploys < /tmp/jb-wallet.b64
   ```

4. **Railway: the volume and the public address, on the API only.**
   ```
   railway volume add --mount-path /app/.secrets -s jellybean-api
   railway domain -s jellybean-api --port 4020
   ```
   Keep the API at one replica: state is JSON files and transaction order is kept in memory.

5. **Railway: deploy both** (this uploads the working directory and builds the `Dockerfile`).
   ```
   railway up -s jellybean-shop --detach
   railway up -s jellybean-api --detach
   ```
   In the API's logs, look for `seed-secrets: wrote wallet.json` and `JellyBean API on ...`, and make sure
   the line `JB_API_KEY is not set` is **absent**. Then delete `/tmp/jb-wallet.b64` and `/tmp/jb-state.b64`.

6. **Vercel: the web app.** Import the repository, set **Root Directory** to `apps/web` (the framework is
   detected as Next.js and the workspace install runs from the repo root), and set:

   | Variable | Value |
   |---|---|
   | `API_URL` | `https://` plus the API's Railway address from step 4 |
   | `JB_API_KEY` | the same value as on the API |
   | `JB_FAMILY_PASSCODE` | your phrase |
   | `JB_SESSION_SECRET` | from step 1 |

7. Check from outside (replace the hosts):
   ```
   curl -s -o /dev/null -w '%{http_code}\n' https://API_HOST/health          # 200
   curl -s -o /dev/null -w '%{http_code}\n' https://API_HOST/family          # 401
   curl -s -o /dev/null -w '%{http_code}\n' https://WEB_HOST/                 # 200
   curl -s -o /dev/null -w '%{http_code}\n' https://WEB_HOST/api/health       # 200
   curl -s -o /dev/null -w '%{http_code}\n' https://WEB_HOST/api/family       # 401
   curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' https://WEB_HOST/parent   # 307 .../sign-in?next=%2Fparent
   ```
   Then sign in in a browser, open `/parent`, and check the session cookie is marked `Secure`.

8. After the first good start you may remove `JB_WALLET_JSON_B64` and `JB_STATE_SEED_B64` from the **API**
   service: the files are on the volume now. Keep `JB_WALLET_JSON_B64` on the shop (it has no volume).

9. Each API deploy stops the old container first (a volume allows only one), so there is a short gap, and
   anything half-way through a transaction at that moment is lost from memory (the chain still has it).

## Limits and timeouts

- The web app's `/api/*` route handler waits **120 seconds** for the API to start answering
  (`JB_PROXY_TIMEOUT_MS` changes it) and declares `maxDuration = 300` for Vercel. Slow actions answer
  `202` and are polled, so nothing depends on a long request. If the Vercel plan allows less than 300
  seconds the build will say so; lower `maxDuration` in `apps/web/src/app/api/[...path]/route.ts` to match.

## Risks

- **Custodial keys on a public host.** The API holds the seed phrase for the parent, treasury, sponsor,
  shop and every agent account. These are testnet accounts and the CCD is worthless, but anyone who gets
  the passcode, the API key or the seed can drain them, pause or revoke agents, and wreck the demo.
  Do not reuse this wallet for anything else, and never point this build at mainnet.
- **The API is on the internet.** Vercel cannot join Railway's private network, so the API has a public
  address and `JB_API_KEY` is its only guard. The routes left open without the key are `GET /health`,
  `GET /badge/:id`, `/facilitator/*`, `GET /familyshop/items`, `GET /familyshop/items/:id` and
  `GET /shops/*/items`. The facilitator routes are checked (registered agent wallets only, signed refusal
  reports, rate limits), but they spend the sponsor's CCD and the facilitator's Sepolia ETH.
- **The seed sits in two services' variables** (API and shop) and on the volume. The shop only needs its
  own key, but today every key comes from the one seed. A shop with its own wallet is the fix.
- **One instance only for the API.** State is JSON files written by one process, and transaction nonces
  are kept in order in memory (`inOrder`). Two instances would corrupt both. Do not add replicas.
- **`NODE_ENV=development` on the API** means Express includes stack traces in its default error pages.
- **A shared passcode leaks.** Once it is in a video, a chat or a judge's notes, treat it as public and
  change it (that also signs everyone out).
- **No backups.** Copy `.secrets/` down from the volume, or keep this machine's copy, before the demo.

## Not verified

The deploy above settled: the 26 KB `JB_STATE_SEED_B64` variable (Railway accepted it), outbound gRPC from
Railway, the Vercel build from `apps/web`, the `Secure` cookie behind Vercel, and writing to the volume.
The two-service layout (`RAILWAY_PRIVATE_DOMAIN`) was not used and is still untried. Still open:

- A slow action (over 60 seconds) end to end through Vercel's 300-second `maxDuration` on the Hobby plan.
- The address the wrong-passcode limit sees comes from `X-Forwarded-For`, which a visitor may be able to
  influence; the overall limit of 40 per 10 minutes does not depend on it.
- The verified-adult proof needs Concordium's verifier service (`VERIFIER_SERVICE_URL`, default
  `http://localhost:8000`). Nothing here hosts one, so a new parent cannot complete the 18+ proof on the
  deployed site; the demo family's proof is already on chain.
