# Putting JellyBean on a public URL (Render)

Status: **prepared, not deployed.** `render.yaml` and everything below were written without creating
anything on Render. The sign-in, the API key and the proxy were tested locally against a production
build; the Render-specific parts are listed under "Not verified" at the end.

## What is exposed and what protects it

| Piece | Reachable from | Protection |
|---|---|---|
| Web app (`jellybean-web`) | the internet | Public pages are open. Everything else needs the family passcode. |
| API (`jellybean-api`) | Render's private network only | `JB_API_KEY` on every route except the shop-facing ones. |
| Outside shop (`jellybean-shop`) | Render's private network only | None needed: it holds a catalogue and sells by x402. |

Three settings do the work. Set all three on a public host.

- **`JB_API_KEY`** (web and API, same value). The API refuses every route without it except
  `GET /health`, `GET /badge/:id`, `/facilitator/*`, `GET /familyshop/items`, `GET /familyshop/items/:id`
  and `GET /shops/*/items`. The web app adds the key on its server; the browser never sees it.
  On its own this only stops direct calls to the API: the web app still forwards for anyone.
- **`JB_FAMILY_PASSCODE`** (web). With it set, only `/`, `/check`, `/merchants`, `/store`,
  `/store/product`, `/sign-in` and the API paths `/api/badge/*`, `/api/shops/*/items`, `/api/health`
  are open. Everything else needs a session from `/sign-in`.
- **`JB_SESSION_SECRET`** (web). Signs the session cookie (HMAC-SHA256). If the passcode is set and
  this is missing, nobody can sign in: the app fails closed.

The session is a cookie named `jb_session`: HTTP-only, SameSite=Lax, `Secure` when the visitor came
over HTTPS, valid for 12 hours. Changing the passcode or the secret signs everyone out. Wrong
passcodes are limited to 5 per visitor address and 40 in total per 10 minutes, counted in the web
server's memory (a restart clears the count). `/sign-out` ends the session.

**This is one shared passcode for a demo, not per-person accounts.** Everyone who knows it can do
everything a parent can. The real sign-in is the parent's own wallet (see `docs/GO-LIVE.md`).

## What the API needs from the host

The API and the shop read their keys from `<repo root>/.secrets/wallet.json` (one seed phrase; every
account is derived from it, see `packages/concordium/src/wallet.ts`). The API also **writes** there:
new agent accounts are added to `wallet.json`, and each feature keeps its state in a JSON file beside it
(`family.json`, `allowance.json`, `goals.json`, `lessons.json`, `familyshop.json`, `create-jobs.json`,
and others). There is no database.

So a deploy needs:

1. **A persistent disk mounted at `<repo root>/.secrets`** on the API service. On Render's Node runtime
   that is `/opt/render/project/src/.secrets`. Without it, every deploy or restart forgets the agents
   created since the last one, and their keys.
2. **The wallet on that disk.** `scripts/seed-secrets.mjs` runs before the API starts and writes
   `wallet.json` from `JB_WALLET_JSON_B64` when the file is not there yet. It never overwrites.
3. **Optionally the rest of today's demo state** (the children's names and avatars, shop items, goals).
   Without it the on-chain agents still exist but the app has no profiles for them. Either pack it into
   `JB_STATE_SEED_B64` (below) or copy the files onto the disk with `scp` once SSH is enabled.
4. **The shop needs the wallet too** (it signs refusal reports as `merchantOutside`). It has no disk:
   the seed script rewrites `wallet.json` from the same variable on every start.
5. **`NODE_ENV` must not be `production` on the API.** The routes that sign for the family switch
   themselves off in production (`devSigner` in `apps/api/src/shared.ts` and `create.ts`). The Blueprint
   sets `NODE_ENV=development` on the API for that reason. The web app is a normal production build.

## Steps

1. Push the repository to GitHub or GitLab. Check `.secrets/` and `.env*` are not in it (`.gitignore`
   covers them).
2. On your machine, make the values. Do not paste them anywhere but Render's secret fields.
   ```
   openssl rand -hex 32                      # JB_API_KEY
   openssl rand -hex 32                      # JB_SESSION_SECRET
   base64 < .secrets/wallet.json | tr -d '\n' > /tmp/jb-wallet.b64        # JB_WALLET_JSON_B64
   node scripts/seed-secrets.mjs pack /tmp/jb-state.b64                   # JB_STATE_SEED_B64 (optional)
   ```
   Choose `JB_FAMILY_PASSCODE`: a phrase of four or more words. The limit on wrong tries slows guessing;
   it does not make a short code safe.
3. In Render: New, Blueprint, pick the repository. It reads `render.yaml` and asks for each value marked
   `sync: false`: `JB_API_KEY` (twice, same value), `JB_FAMILY_PASSCODE`, `JB_SESSION_SECRET`,
   `JB_WALLET_JSON_B64` (twice), `JB_STATE_SEED_B64` and `ANTHROPIC_API_KEY` (both optional; leave empty
   to skip).
4. Apply. Wait for all three services to be live. Delete `/tmp/jb-wallet.b64` and `/tmp/jb-state.b64`.
5. In the API's logs, look for `seed-secrets: wrote wallet.json` and `JellyBean API on ...`, and make sure
   the line `JB_API_KEY is not set` is **absent**.
6. Check from outside (replace the host):
   ```
   curl -s -o /dev/null -w '%{http_code}\n' https://HOST/                 # 200
   curl -s -o /dev/null -w '%{http_code}\n' https://HOST/api/health       # 200
   curl -s -o /dev/null -w '%{http_code}\n' https://HOST/api/family       # 401
   curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' https://HOST/parent   # 307 .../sign-in?next=%2Fparent
   ```
   Then sign in in a browser, open `/parent`, and check the session cookie is marked `Secure`.
7. After the first good start you may remove `JB_WALLET_JSON_B64` and `JB_STATE_SEED_B64` from the **API**
   service: the files are on the disk now. Keep `JB_WALLET_JSON_B64` on the shop (it has no disk).
8. Auto-deploy is off in the Blueprint. Deploy by hand when you mean to: each API deploy stops the
   old instance first (a disk allows only one), so there is a short gap, and anything half-way through
   a transaction at that moment is lost from memory (the chain still has it).

## Limits and timeouts

- The old `/api/*` rewrite cut requests at 30 seconds. The route handler that replaced it waits
  **120 seconds** for the API to start answering (`JB_PROXY_TIMEOUT_MS` changes it). A 45-second
  response was tested and passed through. Above that setting, Node's own `fetch` gives up waiting for
  response headers at 300 seconds. Slow actions still answer `202` and are polled, so nothing depends
  on a long request.
- Render's own limit on a single HTTP response is, from memory of their documentation, 100 minutes.
  That was not checked for this work.

## Risks

- **Custodial keys on a public host.** The API holds the seed phrase for the parent, treasury, sponsor,
  shop and every agent account. These are testnet accounts and the CCD is worthless, but anyone who gets
  the passcode, the API key or the seed can drain them, pause or revoke agents, and wreck the demo.
  Do not reuse this wallet for anything else, and never point this build at mainnet.
- **The seed sits in two services' environment** (API and shop) and on the disk. The shop only needs its
  own key, but today every key comes from the one seed. A shop with its own wallet is the fix.
- **One instance only for the API.** State is JSON files written by one process, and transaction nonces
  are kept in order in memory (`inOrder`). Two instances would corrupt both. `numInstances: 1` and the
  disk enforce it; do not turn on autoscaling.
- **One instance for the web app too**, unless you accept that the wrong-passcode counter is per
  instance.
- **`NODE_ENV=development` on the API** means Express includes stack traces in its default error pages.
- **A shared passcode leaks.** Once it is in a video, a chat or a judge's notes, treat it as public and
  change it (that also signs everyone out).
- **The facilitator sponsors fees.** With the API private, `/facilitator/*` can only be called from the
  other two services. If you later make the API a public web service so that outside shops can use the
  facilitator, those routes and `/familyshop/items/:id` become reachable by anyone. They are checked
  (registered agent wallets only, signed refusal reports, rate limits), but they spend the sponsor's CCD.
- **No backups.** Take a disk snapshot, or copy `.secrets/` down, before the demo.

## Not verified

Nothing was created on Render, so these are untested:

- That the Blueprint passes Render's validation (`render blueprints validate` was not run), including the
  two private services referring to each other with `fromService`. If Render refuses the cycle, replace
  `SHOP_HOSTPORT` and `API_HOSTPORT` with fixed values (`jellybean-shop:10000`, `jellybean-api:10000`).
- That `healthCheckPath` is honoured on private services, and the plan names and region.
- The build on Render: pnpm version detection from `pnpm-lock.yaml` (the lockfile is pnpm 9), `--prod=false`
  installing dev dependencies (the API runs through `tsx`), Node 22 via `NODE_VERSION`.
- The disk mount path `/opt/render/project/src/.secrets` (it follows from Render's documented source
  directory for native runtimes), and file permissions on the mounted disk.
- Whether Render accepts an environment value the size of `JB_STATE_SEED_B64` (about 15 KB today).
- Outbound gRPC to `grpc.testnet.concordium.com:20000` from Render.
- The `Secure` cookie flag depends on Render sending `X-Forwarded-Proto: https`. Locally it was tested by
  sending that header by hand.
- The address the wrong-passcode limit sees comes from `X-Forwarded-For`, which a visitor may be able to
  influence; the overall limit of 40 per 10 minutes does not depend on it.
- The verified-adult proof needs Concordium's verifier service (`VERIFIER_SERVICE_URL`, default
  `http://localhost:8000`). The Blueprint does not include one.
