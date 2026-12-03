# Families: the demo and real users

JellyBean runs many families on one server. Two kinds exist.

| | Demo family | Real family |
|---|---|---|
| Who it is | The family this build has always shown (Maya, Leo) | One per parent Concordium account |
| Sign-in | "Try the demo" (the family passcode, when one is set) | The parent's Concordium browser wallet signs a message |
| Parent's key | Held by the server (development custody) | In the parent's wallet. The server never has it |
| Parent's transactions | Signed by the server | Handed to the wallet, which signs and sends them |
| Family jar | The `treasury` account | An account the server creates for the family at first sign-in (`jar-<address>`) |
| State files | `.secrets/` | `.secrets/families/<parent address>/` |
| Agent keys | Held by the server | Held by the server (an agent has to pay on its own) |

## How a request finds its family

- The web app keeps a signed cookie `jb_family` holding `demo` or the parent's address.
- Its API proxy (`apps/web/src/app/api/[...path]/route.ts`) adds the header `x-jb-family` to every call. The browser never sets it; the API key stops anyone else calling the API.
- The API (`apps/api/src/family-context.ts`) reads the header. No header means the demo family, which keeps scripts and tests working.
- `server.ts` builds one set of routers per family, inside `runAs(family, …)`. The family is also kept in AsyncLocalStorage, so `currentFamily()` works anywhere in a request or in a job the request started.

Inside a route module:

- `currentFamily().owner` is the parent's account. Use it wherever the code used `account('parent')`.
- `currentFamily().jar` is the family jar. Use it wherever the code used `account('treasury')`.
- `stateFile('goals.json')` is the family's own copy of a state file. Call it when reading or writing, never at module load.
- `currentFamily().cache` holds short-lived values read from chain.
- Global things stay global: the sponsor, the facilitator, the shops' accounts, the verifier.

## How a parent's wallet signs

`sendBuilt(built, owner)` in `packages/concordium` is the one place registry calls are sent. When `owner.external` is set (a real family), it does not sign. It calls `askWallet`, which:

1. turns the built call into the form the browser wallet takes (`toWalletCall`: JSON parameters and a schema, checked to serialise back to the same bytes);
2. puts it in the family's `pending` list with a label;
3. waits up to 100 seconds.

The parent pages poll `GET /wallet/pending`. For each entry the page asks the wallet to sign and send it, then posts the hash to `POST /wallet/pending/:id`. The API waits for the chain to finalize the transaction and checks it is the call that was asked for (same sender, contract, entrypoint and parameter) before the waiting code continues. `{ "rejected": true }` ends the wait with an error.

So route code does not change shape: a route that awaited `setRule(parent, …)` still does, and for a real family that await includes the parent approving in their wallet. Wrap a step in `describedAs('Pause Bean', () => …)` to give the wallet prompt a readable label.

## API surface added for this

| Route | For |
|---|---|
| `POST /auth/verify-signature` `{address, message, signature}` | Web sign-in: true only if that account signed that message. Creates the family and its jar on first use. |
| `GET /families/me` | `{ id, demo, signing: 'server' \| 'wallet', parent, jar }` |
| `GET /wallet/pending` | `{ pending: [{ id, label, call, askedAt }] }` |
| `POST /wallet/pending/:id` `{transaction}` or `{rejected: true}` | The wallet's answer |

`call` is `{ contract: {index, subindex}, receiveName, maxEnergy, parameters, parameterSchema }`, used as:

```js
provider.sendTransaction(account, AccountTransactionType.Update,
  { amount: CcdAmount.zero(), address: ContractAddress.create(index, subindex),
    receiveName: ReceiveName.fromString(receiveName), maxContractExecutionEnergy: Energy.create(maxEnergy) },
  parameters, { type: 'parameter', value: parameterSchema });
```

## What a real parent pays for

- Their own transactions (register, rule changes, pause, revoke, attaching the proof): fees from their wallet. Measured on testnet, a registry call costs 14 to 27 CCD, so registering an agent (two calls) is about 50. The wallet is offered measured energy (a dry run plus 30%), not the registry service's flat 30,000, which would need about 254 CCD in the wallet to send.
- Allowances, top-ups and lesson rewards: from the family jar, which the parent funds with an ordinary transfer from their wallet. An ordinary transfer on testnet costs about 4.5 CCD in fees.
- Purchases by the agent: the fee is sponsored, as before.

## The family shop is public, so it names its family

The family shop's catalogue and its paid route are called without a session (by the x402 buyer). They take `?family=<demo|address>`, read only on `/familyshop/items…` and `/shops/family/items`, and only for a family that already exists. Every internal caller passes it.

## Checked without a browser

`scripts/e2e-wallet-family.ts` plays the parent's wallet against a private API instance on testnet: it signs in with a signed message, creates an agent (two wallet prompts), pauses it, declines one prompt, checks the demo family cannot see the agent and that this family cannot change a demo agent, then revokes. A run costs about 76 test CCD.

## Not done

- Email sign-up for parents without a wallet.
- The real browser extension has not signed anything yet: sign-in, a registry call and the 18+ proof all need a person with the wallet installed.
- Requests waiting for a wallet are kept in memory. A restart fails the job in progress; trying again works.
- The 18+ proof made by a wallet has not been run end to end by a person (see `infra/verifier/README.md`).
- State is still JSON files, now one folder per family. Postgres is the next step.
