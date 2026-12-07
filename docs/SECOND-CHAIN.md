# Second chain: an Ethereum address that carries the agent's Concordium identity

Status on 7 Dec 2026: **the identity link is live on Concordium testnet for both demo agents.**
A payment in USDC on Ethereum Sepolia has settled, with its record on Concordium (7 Dec, see "The payment on Sepolia").

## What is proven on testnet

An agent's Ethereum key is linked to its record in the Concordium Agent Registry, and the link reads
back in both directions from chain. The agent's Concordium paying wallet (`agent_wallet`) is a separate
field and was not changed, so Concordium payments keep working.

| Agent | Ethereum address (Sepolia namespace) | 1. Key bound to the parent's account | 2. Agent pointed at the key |
|---|---|---|---|
| 1645 (Leo / Pip) | `0x46185C43daA6D8dCDCa3d7451f8D2643D55a11aA` | [86febe6a…](https://ccdexplorer.io/testnet/transaction/86febe6a1332aae67540efc17146fc7a3370942f3bf71d2d98ef3b62555420fa) | [84cc3a66…](https://ccdexplorer.io/testnet/transaction/84cc3a662174c6a14b45f02b46224b67d737c5d93805ee7d6e52697a9ba664d9) |
| 1628 (Maya / Bean) | `0xBb76dBC3eDe7937DBCC57E77dF56A006759d3015` | [91d4da78…](https://ccdexplorer.io/testnet/transaction/91d4da78ef8d3f5f4751516cede698f3490c4d9707e7fb456d56369c39a8157f) | [75e5f715…](https://ccdexplorer.io/testnet/transaction/75e5f715a72db681ef90b3d73013e4dbb4a777a12f74adc06dd67ef62164daa6) |

1645 was linked by the spike (`scripts/spike5-evm-link.ts`), 1628 by the API route
(`POST /agents/1628/evm/link`), about 30 seconds end to end. Four Concordium transactions in total, all
from the parent account. Linking sends no Ethereum transaction.

Read back from chain after linking:

- agent to address: `agent_of {token_id: "1645"}` returns `external_reference.key.public_key_hex`; the address is the keccak hash of that key.
- key to agent: `agent_by_external_reference` returns agent 1645 with its badge, owner, status and unchanged `agent_wallet`.
- key to accountable adult: `owner_of_key` returns the parent's Concordium account, `status: "Active"`, `proof_scheme: "ethereum-personal-sign"`.
- `get_agent_wallet` returns the same Concordium wallet as before the link, for both agents.

### How the link is stored

Two contracts, two transactions, both signed and paid by the agent's owner (the parent):

1. **External key registry (CIS-8), contract `12801,0`**, `CIS-8.registerExternalKey`. Records "this secp256k1 key is
   controlled by this Concordium account". The contract only accepts it with a signature made by the Ethereum
   key (EIP-191 personal sign) over canonical bytes that name the Concordium account, the contract and the
   chain's genesis hash. So the parent cannot claim a key it does not hold.
2. **Agent Registry (CIS-8004), contract `12802,0`**, `CIS-8004.setExternalReference`. Points the agent's record at
   that key. Only the agent's owner can call it, and only for a key the owner has bound in step 1.

### Exact call sequence (registry service, `network: "testnet"`)

```
build_cis8_canonical_bytes {
  concordium_account: <parent>, external_namespace: "eip155:11155111", external_key_namespace: "eip155:11155111",
  external_key_type: "secp256k1-uncompressed", external_public_key_hex: <65 bytes, starts 04, no 0x>,
  proof_scheme: "ethereum-personal-sign" }
  -> { bytes_hex (257 bytes, prefix "CIS-8/v1/canonical"), contract_address, genesis_hash }

signature = personal_sign(agent's Ethereum key, raw bytes)        // 65 bytes r,s,v; v as 27/28 or 0/1 both pass

build_cis8_register {
  external_key: { namespace: "eip155:11155111", key_type: "secp256k1-uncompressed", public_key_hex },
  proof: { scheme: "ethereum-personal-sign", signature_hex }, sender: <parent> }
  -> sign-ready call to CIS-8.registerExternalKey; the parent signs and sends

build_set_external_reference {
  token_id, sender: <parent>,
  external_reference: { contract_address: {index: 12801, subindex: 0}, kind: "Cis8",
                        key: { namespace, key_type, public_key_hex } } }
  -> sign-ready call to CIS-8004.setExternalReference; the parent signs and sends
```

Every candidate was run through the node's `invokeContract` first (free), so only calls the contract accepts were sent.

### What the contracts refuse (simulated, nothing sent)

| Attempt | Result |
|---|---|
| Public key as 64 bytes (no `04`) or as the 20-byte address | CIS-8 reject `-7102` |
| Signature without the recovery byte (64 bytes) | CIS-8 reject `-7100` |
| Valid signature by the same key over a different message | CIS-8 reject `-7100` |
| `setExternalReference` to a key nobody bound in CIS-8 | CIS-8004 reject `-7206` |
| `setExternalReference` to a key already linked to another agent | CIS-8004 reject `-7204` |
| `setExternalReference` sent by an account that does not own the agent | CIS-8004 reject `-7201` |
| `set_agent_wallet_canonical_bytes` with an Ethereum address as `new_wallet` | tool error: `not a valid Base58` |

The last row matters: on the live service `setAgentWallet` takes a Concordium account only. The documented
"EIP-712 Ethereum agent wallet" is not available on testnet, and it would have replaced the Concordium wallet
anyway. The external reference is the mechanism that adds a key without replacing anything.

Other things learned:

- One agent has one external reference, and one key can be referenced by one agent.
- The key's identity includes the namespace. `owner_of_key` for the same key under `eip155:84532` (Base Sepolia) returns null.
- `owner_of_key` answers with the key in compressed form; lookups accept either form.
- `agents_by_owner` and `list_agents` (the indexer) do not include the external reference. `agent_of` (chain) does.
- Revoking or transferring the agent clears the external reference (per the service's tool descriptions; not tested).

## How a shop on Sepolia uses it

The shop is paid by an Ethereum address. It needs to know which agent that is and what its parent allows.

The registry is keyed by **public key**, not by address, and an address cannot be turned back into a key.
That is not a problem at payment time: an x402 payment on an EVM chain is a signed EIP-3009 transfer
authorisation, and the payer's public key is recoverable from that signature.

```ts
import { publicKeyFromSignature } from '@jellybean/evm';
// packages/guard/src/evm.ts, re-exported from the package's index.
import { checkEvmPayer } from '@jellybean/guard';

// hash = EIP-712 digest of the transfer authorisation in the payment payload
const publicKey = await publicKeyFromSignature(hash, authorisationSignature);
const decision = await checkEvmPayer(payerAddress, { id, name, priceMicroCcd, minAge }, guardConfig, { publicKey });
if (!decision.ok) return res.status(403).json({ refused: true, reason: decision.reason, detail: decision.detail });
```

`checkEvmPayer` does this, reading only Concordium:

1. Checks the public key hashes to the paying address.
2. `agent_by_external_reference` finds the agent; `owner_of_key` must say the agent's owner still controls the key.
3. Calls the same `checkAgent` a Concordium shop uses, with the agent's badge: revoked, paused, verified adult,
   age band, limit per purchase. Same refusal reasons.

Before a payment exists (the first, unpaid request), the agent can present its badge as it does on Concordium:
`checkEvmPayer(address, item, config, { badge })` accepts it only if that badge's linked key hashes to the
paying address, and answers `wrong_wallet` otherwise.

A shop that does not want to run our code can ask the public route instead:

```
GET /evm/0x46185C43daA6D8dCDCa3d7451f8D2643D55a11aA?publicKey=04…      (or ?badge=…)
-> { address, explorerUrl, chain: "eip155:11155111", tokenId: "1645", badge, status: "active",
     verifiedAdult, adultProof, ageBand: "13-15", maxPerPurchaseMicroCcd: "5000000",
     chains: ["concordium", "eip155:11155111"], linkedTransaction, concordiumExplorerUrl }
404 { error: "not_linked", address } when the address belongs to no agent
```

With neither `publicKey` nor `badge`, that route only searches the agents of this deployment's parent account.

Checked live (read only) through `checkEvmPayer` with a key recovered from a signature: Pip buying a 1 CCD
item is allowed; a 16+ item is refused `age_gate`; a 9 CCD item is refused `over_cap`; Bean (paused at the
time) is refused `paused`; Bean's address with Pip's badge is refused `wrong_wallet`; an unlinked address is
refused `unknown_agent`.

### Limits to be honest about

- **The limit is in CCD.** `jb.maxPerPurchase` is micro CCD. A shop charging in USDC must convert its price to
  CCD before the check (`Item.priceMicroCcd`). No rate source is built.
- **Custody.** In development the API holds the agent's Ethereum key (`.secrets/evm-keys.json`, mode 0600), as it
  holds the agent's Concordium key.
- **The key is bound to the parent's account, not to the agent's.** CIS-8 says "the parent controls this key";
  the agent's record then points at it. That is the accountability we want, but it means the parent, not the
  agent, is the registered owner of the key.

## The payment on Sepolia

Status on 7 Dec 2026: **settled once, end to end.** Pip (agent 1645) bought a 1 CCD book for 0.01 USDC:
[payment on Sepolia](https://sepolia.etherscan.io/tx/0xe9efa7d7c40b78b39c407a49f846d5e4f960205194a23dbc9181b86f86c8c334), [record on Concordium](https://ccdexplorer.io/testnet/transaction/d26f638e3ec27d68c08970dc4a56d8ba6b59fcc0644f72389a3ac0bc1687733b). The parent's timeline shows it as a purchase with both links.

### How it works

1. The agent asks the shop for an item at `GET /evm/items/:id`, showing its badge and the Ethereum address that will pay.
2. The shop's guard (`sellEvm` in `packages/guard/src/evm.ts`) checks the parent's rules on Concordium and answers 402
   with the price in USDC. A refusal here is signed by the shop and recorded on the agent's Concordium account.
3. The agent signs a USDC transfer authorisation (EIP-3009, the x402 `exact` scheme) with its linked Ethereum key. It
   sends no transaction and needs no ETH.
4. The guard recovers the public key from that signature, finds the agent the key is linked to, and checks the rules
   again. Nothing the buyer typed is trusted for identity.
5. The facilitator (`apps/api/src/evmpay.ts`, `POST /facilitator/evm/verify` and `/settle`) checks the payment, checks
   on Concordium that the payer is a registered agent that is active and not paused, submits
   `transferWithAuthorization` to the USDC contract and pays the gas.
6. The facilitator then writes a zero-amount memo transfer to the agent's Concordium account:
   `{ t: "buy", a, i, x: <Sepolia transaction>, n: "eip155:11155111", u: <USDC units> }`. The parent's timeline shows it
   as a purchase paid in USDC, with links to both chains. The timeline accepts such a record only from the audit account.

The agent's side is `buyItemEvm` in `packages/evm/src/buyer.ts`. The API buys with `POST /agents/:tokenId/buy`
and `"chain": "ethereum"`. In the web app, the demo shop's product page has a "Pay in" choice.

### What has been run

- Live, on the Ethereum route, through the API, the shop and the guard: Pip buying a 50 CCD console is refused
  `over_cap`; Bean (paused) is refused `paused`. Both refusals were written to Concordium
  ([over the limit](https://ccdexplorer.io/testnet/transaction/370679c838f059bd3a1a9dea54a51425852ac5d866ef7989e1ec70fc33206e10),
  [paused](https://ccdexplorer.io/testnet/transaction/6c1c06e3d85482df62ab8f0c4b5c84adf99e92ba53de2944536db9e63994784e)).
- Before the agents were funded, an allowed purchase reached the facilitator and stopped at `insufficient_funds`.
- A payment signed by Pip's key was dry-run against the real Sepolia USDC contract: it gets past the contract's
  signature check and reverts only with "transfer amount exceeds balance". The same payment with the amount changed
  reverts with "invalid signature".
- Unit tests cover the payment checks (`packages/evm/src/pay.test.ts`).

- 7 Dec: `POST /agents/1645/buy` with `"chain": "ethereum"` answered `bought`. The USDC moved on Sepolia, the facilitator paid the gas, the
  memo record was written to Pip's Concordium account, and `GET /agents/1645/timeline` returns it with the Sepolia transaction.

**Not run:** a purchase by Bean, a purchase from the web page's "Pay in" choice, and Base Sepolia.

### What it needs to settle a payment

On this machine both are in place (7 Dec): each agent holds about 20 test USDC and the facilitator 0.01 Sepolia ETH. A new deployment makes its own facilitator key and needs its own ETH.

| What | Address | From where |
|---|---|---|
| Test USDC for each paying agent (1 USDC is plenty: a 1 CCD item is 0.01 USDC) | Pip `0x46185C43daA6D8dCDCa3d7451f8D2643D55a11aA`, Bean `0xBb76dBC3eDe7937DBCC57E77dF56A006759d3015` | https://faucet.circle.com, choose Ethereum Sepolia |
| Sepolia ETH for gas (0.01 is plenty) | the facilitator, `GET /facilitator/evm/supported` names it (on this machine `0x656582cDB43c91b49BbF10C7f35d3EA13c1015F5`) | Google Cloud's Web3 faucet, or any Sepolia faucet |

The facilitator's and the demo shop's Ethereum keys are made on first use and kept in `.secrets/evm-keys.json` under
`services`, so they differ per deployment.

### Limits

- **Prices.** The shop's USDC price is its CCD price times a fixed demo rate (`JB_USDC_PER_CCD`, default 0.01). The
  parent's limit is still checked against the CCD price. A real shop would set USDC prices and convert for the check.
- **The record is written after the money moves.** If the Concordium write fails, the sale stands and the answer says
  the record is missing. A retry queue is not built.
- **Our own facilitator.** It follows the x402 `exact` payload for EVM chains but is not the stock `@x402/evm` one.

**Fallback: Base Sepolia.** Set `JB_EVM_CHAIN=base-sepolia` on the API and the shop. Circle's faucet also serves
Base Sepolia (USDC `0x036CbD53842c5426634e7929541eC2318d3F5dCF`), and our facilitator then needs Base Sepolia ETH
instead. The same key gives the same address on every EVM chain, and the guard accepts a link under any `eip155:*`
namespace, so the existing links already identify the agents there. Not run.

## Where the code is

- `packages/evm` (`@jellybean/evm`): `loadOrCreateEvmKey`, `personalSign`, `linkEthKey`, `ethAddressOf`, `ethKeyOf`,
  `agentOfEthKey`, `agentOfEthAddress`, `publicKeyFromSignature`, `linkTransactionOf`. One dependency: `viem`.
- `packages/evm/src/pay.ts` and `buyer.ts`: `signEvmPayment`, `payerOf`, `verifyEvmPayment`, `settleEvmPayment`, `buyItemEvm`.
- `packages/guard/src/evm.ts`: `checkEvmPayer`, `sellEvm`.
- `apps/api/src/evmpay.ts`: the facilitator routes under `/facilitator/evm`.
- `apps/api/src/evm.ts`: `GET /agents/:tokenId/evm`, `POST /agents/:tokenId/evm/link` (202, then
  `GET /agents/:tokenId/evm/link/:id`), public `GET /evm/:address`.
- `apps/web/src/components/evm/LinkedEthereum.jsx`: the Ethereum row for the "Linked wallets" card.
- `scripts/spike5-evm-link.ts`: the spike. It simulates every variant and sends only with `SEND=1`.
