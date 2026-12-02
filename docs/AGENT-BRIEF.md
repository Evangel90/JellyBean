# Working brief for build agents

JellyBean is a hackathon project on Concordium testnet (deadline 9 Dec 2026). Each child has an AI money
agent registered in the Concordium Agent Registry; a verified adult is accountable for it; shops check the
agent's badge and on-chain rules before taking an x402 payment. Read `PLAN.md` for the product.

## Layout
- `packages/concordium` chain access: `account(name)` (dev keys from `.secrets/wallet.json`), `transferWithMemo(sender, to, microCcd, memo)`,
  `registry(tool, args)`, `sendBuilt`, `setRule/getRule`, `balanceOf(address)`, `agentTimeline`, `buyItem`,
  `createAgentAccount(name)`, `accountByAddress(address)`, `explorerTx/explorerAccount`. Memo JSON (max 256 bytes):
  `{v:1, t:'buy'|'earn'|'allowance'|'goal'|'refused', a:<agent token id>, i?:<item/lesson/goal id>, r?, m?}`.
- `packages/guard` merchant middleware (`sell`, `checkAgent`).
- `apps/api` Express API on :4020. `src/server.ts` mounts one router per feature file. `src/shared.ts` has
  `devSigner`, `fail(res, err)` and **`inOrder(senderAddress, job)`: every transaction you send from ANY account
  must go through `inOrder(thatAccount.address, ...)`** so nonces stay in order across modules.
  `src/family.ts` exports `findAgent(id)`, `viewOf(record)`, `profileOf(tokenId)`, `saveProfile`, `cached`, `clearCache()` (call after any write), `balanceOf`.
  `src/shop.ts` shows the pattern for slow actions: the Next proxy cuts requests at 30 s and a testnet
  transaction takes 10 to 35 s, so slow POSTs answer `202 {status:'pending', id}` and the page polls a GET.
- `apps/web` Next.js 16 (read `apps/web/AGENTS.md`). Screens live in `src/screens/*.jsx`, routes in `src/app/**/page.tsx`.
  The browser calls the API through `/api/*`. Helpers: `src/lib/live.js` (`useApi`, `postApi`, `ccd`, `toRow`, `band`).
  Components: `ParentShell`, `ChildShell` (+ `kidHref`, `DEFAULT_AGENT`), `Bits.jsx` (StatusPill, Amount, ExplorerLink, CopyButton, TimelineRow, Banner),
  `BeanFace`, `art/Bean.jsx` (Bean, Jar, Shield, BeanMark), `BadgeQr`, `ThemeToggle`, `Logo`.
  Hand-written examples to copy the style of: `screens/FamilyHome.jsx`, `screens/AgentDetail.jsx`, `screens/Landing.jsx`.
- Design system: `apps/web/src/styles/jellybean.css` (tokens and classes: card, btn, pill, banner, tl-row, rule, seg, input-group,
  steps, progress, lesson, shop, bubble, refusal, g2/g3/g4, split, row, col...). Use these classes and CSS variables. Do not hard-code
  colours that ignore dark mode. `apps/web/design/*.dc.html` are the original designs: follow their content and flow, not their old look.
- Storage: there is no database. Keep feature state in a JSON file under `.secrets/` (mode 0600, read-modify-write, atomic rename).
- Demo data on testnet: parent owns agent **1628** (Maya / Bean, band 8-12, limit 2 CCD, wallet has little CCD) and **1645** (Leo / Pip, band 13-15, limit 5 CCD, 0 CCD).
  Treasury holds about 19,985 CCD. Accounts by name: parent, treasury, sponsor, merchantFamily, merchantOutside, agent1.

## Rules for every agent
- Other agents are editing this same directory right now. Edit ONLY the files your task lists as yours. If you need something in a file you
  do not own, work around it inside your own files and mention it in your report.
- Do not commit. Do not run `next build` or `next dev`. Do not add dependencies or run `pnpm install` unless your task says you may.
- Do not stop or restart the running servers: web dev :3000 (hot reloads screen edits; proxies `/api/*` to :4020), API :4020 (will NOT
  have your new routes until the lead restarts it), outside shop :4021. Test your API on your own port given in your task, then stop it.
- Testnet CCD is worthless but finite and transactions are slow. Keep live transactions to the few your task allows. On a nonce or duplicate
  error wait a few seconds and retry once. The registry takes 2 to 6 s per call and DNS sometimes fails briefly: handle failures with a clear message.
- Never print or commit anything from `.secrets/`.
- Responsive is required: every screen you touch must work from 320 px to 1920 px wide with no sideways scrolling, in light and dark.
  Use `ParentShell` / `ChildShell` for the frame. Remove the `// GENERATED` marker line from a screen you rewrite.
- Words: plain and specific. No invented numbers or sample people in live screens. If something is not built, say so or leave it out.
  Child screens: short sentences, reading age about 8, celebrate earning and saving, never spending, no pressure tactics.
  A child is only ever a first name, a bean avatar and an age band.
- Before you finish: `pnpm typecheck` and `pnpm test` pass at the repo root; your pages answer 200 at http://localhost:3000 with no compile
  error in the body; your API routes work with curl on your own port.
- To look at a page: `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars --window-size=1440,1200 --virtual-time-budget=20000 --screenshot=<file.png> <url>`
  (add `--blink-settings=preferredColorScheme=1` for light; the machine default is dark). Headless Chrome will not go narrower than 500 px:
  to check phone widths, write a small HTML file in your scratch folder with `<iframe>`s of width 320 and 390 pointing at the page and screenshot that.
- Report back briefly: files changed, exact API shapes, what you tested with results and explorer links, what is unfinished or unverified.

## Update (second round)
- Built and committed since this brief was written: allowance and treasury (`allowance.ts`), lessons, goals, family shop, child home/activity/chat,
  revoke, signed refusal records, a full responsive pass. Read the route file for a feature before you touch its screen.
- An ordinary testnet transfer costs about 4.5 CCD in fees. Only the treasury, parent and sponsor accounts can afford that. Anything sent from an
  agent or goal account must be a sponsored transfer (see `packages/concordium/src/x402.ts` and the sweep in `apps/api/src/allowance.ts`).
- Driving a real browser: `tools/browser-audit.mjs` shows how to run headless Chrome over the DevTools protocol at true device widths, click,
  type and read the page. Copy the approach into your scratch folder for click-through tests; do not edit that file.
- Two API processes share the same on-chain accounts, so `inOrder` cannot protect across your test instance and the main one: on a nonce or
  duplicate error wait a few seconds and retry once, and keep live transactions few.
