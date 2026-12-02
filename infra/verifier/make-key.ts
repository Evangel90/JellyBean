// Writes the key file Concordium's verifier service needs, for a dev wallet account.
//   pnpm exec tsx infra/verifier/make-key.ts [accountName]      (default: verifier)
// Output: .secrets/verifier.export (mode 0600, gitignored), in the browser wallet's export format.
// The service signs its two anchor transactions (request and audit) with this account, so it needs CCD.
import fs from 'node:fs';
import path from 'node:path';
import { SECRETS_DIR, account, balanceOf, client, hdWallet, loadState } from '@jellybean/concordium';

const name = process.argv[2] ?? 'verifier';
const state = loadState();
const entry = state?.accounts[name];
if (!state || !entry) throw new Error(`No dev account named "${name}". Create it first (createAgentAccount('${name}')).`);
const held = account(name);

const info = await client.getAccountInfo(held.accountAddress);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const credId = (Object.values(info.accountCredentials)[0] as any).value.contents.credId as string;
const verifyKey = hdWallet(state).getAccountPublicKey(state.ip, state.identityIndex, entry.credNumber).toString('hex');

const exported = {
  type: 'concordium-browser-wallet-account',
  v: 0,
  environment: 'testnet',
  value: {
    accountKeys: { keys: { 0: { keys: { 0: { signKey: held.signingKey, verifyKey } }, threshold: 1 } }, threshold: 1 },
    credentials: { 0: credId },
    address: held.address,
  },
};
const file = path.join(SECRETS_DIR, 'verifier.export');
fs.writeFileSync(file, JSON.stringify(exported), { mode: 0o600 });
fs.chmodSync(file, 0o600);
console.log(`Wrote the key file for ${held.address} to .secrets/verifier.export`);
console.log(`Balance: ${await balanceOf(held.address)} microCCD (each anchor transaction costs a few CCD on testnet)`);
