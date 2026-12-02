// Step 2 of dev setup: create the testnet accounts JellyBean needs from the issued identity.
// Platform accounts get test CCD from the faucet. Agent and merchant accounts start empty.
import fs from 'node:fs';
import {
  AttributesKeys,
  ConcordiumHdWallet,
  TransactionExpiry,
  createCredentialPayloadNoSeed,
  getAccountAddress,
  serializeCredentialDeploymentPayload,
  signCredentialTransaction,
} from '@concordium/web-sdk';
import { CODE_URI_FILE, WALLET_PROXY, client, explorerAccount, loadState, saveState } from '@jellybean/concordium';

// name -> [credential number, request faucet drop]
const ACCOUNTS: Record<string, [number, boolean]> = {
  parent: [0, true],
  treasury: [1, true],
  sponsor: [2, true],
  merchantFamily: [3, false],
  merchantOutside: [4, false],
  agent1: [5, false],
};

const state = loadState();
if (!state || !fs.existsSync(CODE_URI_FILE)) throw new Error('Run "pnpm identity" first.');

const codeUri = fs.readFileSync(CODE_URI_FILE, 'utf8').trim();
let idObject: any;
for (let i = 0; i < 40 && !idObject; i++) {
  const res = (await (await fetch(codeUri)).json()) as any;
  if (res.status === 'done') idObject = res.token.identityObject.value;
  else if (res.status === 'error') throw new Error(`Identity issuance failed: ${res.detail ?? JSON.stringify(res)}`);
  else {
    console.log(`Identity is ${res.status}, waiting…`);
    await new Promise((r) => setTimeout(r, 5000));
  }
}
if (!idObject) throw new Error('Identity was not issued in time. Try "pnpm accounts" again shortly.');

const globalContext = await client.getCryptographicParameters();
const idps = (await (await fetch(`${WALLET_PROXY}/v1/ip_info`)).json()) as any[];
const idp = idps.find((i) => i.ipInfo.ipIdentity === state.ip);
const wallet = ConcordiumHdWallet.fromSeedPhrase(state.seedPhrase, 'Testnet');
const attributeNames = Object.keys(AttributesKeys).filter((k) => isNaN(Number(k)));

for (const [name, [credNumber, drop]] of Object.entries(ACCOUNTS)) {
  if (state.accounts[name]) {
    console.log(`${name}: ${state.accounts[name].address} (exists)`);
    continue;
  }
  const attributeRandomness = Object.fromEntries(
    attributeNames.map((k) => [
      k,
      wallet
        .getAttributeCommitmentRandomness(state.ip, state.identityIndex, credNumber, (AttributesKeys as any)[k])
        .toString('hex'),
    ]),
  );
  const expiry = TransactionExpiry.fromDate(new Date(Date.now() + 360_000));
  const payload = createCredentialPayloadNoSeed(
    {
      revealedAttributes: [],
      idObject,
      globalContext,
      credNumber,
      ipInfo: idp.ipInfo,
      arsInfos: idp.arsInfos,
      attributeRandomness,
      credentialPublicKeys: {
        keys: {
          0: {
            schemeId: 'Ed25519',
            verifyKey: wallet.getAccountPublicKey(state.ip, state.identityIndex, credNumber).toString('hex'),
          },
        },
        threshold: 1,
      },
      idCredSec: wallet.getIdCredSec(state.ip, state.identityIndex).toString('hex'),
      prfKey: wallet.getPrfKey(state.ip, state.identityIndex).toString('hex'),
      sigRetrievelRandomness: wallet.getSignatureBlindingRandomness(state.ip, state.identityIndex).toString('hex'),
    } as any,
    expiry,
  );
  const signingKey = wallet.getAccountSigningKey(state.ip, state.identityIndex, credNumber).toString('hex');
  const signature = await signCredentialTransaction(payload, signingKey);
  const hash = await client.sendCredentialDeploymentTransaction(
    serializeCredentialDeploymentPayload([signature], payload),
    expiry,
  );
  await client.waitForTransactionFinalization(hash);
  const address = getAccountAddress(payload.unsignedCdi.credId).address;
  state.accounts[name] = { address, credNumber };
  saveState(state);

  let note = '';
  if (drop) {
    const res = await fetch(`${WALLET_PROXY}/v0/testnetGTUDrop/${address}`, { method: 'PUT' });
    note = ` faucet ${res.status}`;
  }
  console.log(`${name}: ${address}${note}\n  ${explorerAccount(address)}`);
}
