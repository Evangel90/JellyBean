// Dev wallet for testnet: one seed phrase, one identity, many accounts derived from it.
// State lives in .secrets/wallet.json at the repo root (gitignored, mode 0600).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AccountAddress, ConcordiumHdWallet, buildBasicAccountSigner } from '@concordium/web-sdk';
import type { AccountSigner } from '@concordium/web-sdk';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
export const SECRETS_DIR = path.join(ROOT, '.secrets');
export const WALLET_FILE = path.join(SECRETS_DIR, 'wallet.json');
export const CODE_URI_FILE = path.join(SECRETS_DIR, 'code_uri.txt');

export interface WalletState {
  seedPhrase: string;
  ip: number;
  identityIndex: number;
  accounts: Record<string, { address: string; credNumber: number }>;
}

export interface Account {
  name: string;
  address: string;
  accountAddress: AccountAddress.Type;
  signingKey: string;
  signer: AccountSigner;
}

export function loadState(): WalletState | undefined {
  if (!fs.existsSync(WALLET_FILE)) return undefined;
  const state = JSON.parse(fs.readFileSync(WALLET_FILE, 'utf8')) as WalletState;
  state.accounts ??= {};
  return state;
}

export function saveState(state: WalletState): void {
  fs.mkdirSync(SECRETS_DIR, { recursive: true, mode: 0o700 });
  fs.writeFileSync(WALLET_FILE, JSON.stringify(state, null, 2), { mode: 0o600 });
  fs.chmodSync(SECRETS_DIR, 0o700);
  fs.chmodSync(WALLET_FILE, 0o600);
}

export function hdWallet(state: WalletState): ConcordiumHdWallet {
  return ConcordiumHdWallet.fromSeedPhrase(state.seedPhrase, 'Testnet');
}

export function account(name: string): Account {
  const state = loadState();
  const entry = state?.accounts[name];
  if (!state || !entry) throw new Error(`Account "${name}" not found. Run "pnpm identity" then "pnpm accounts".`);
  const signingKey = hdWallet(state).getAccountSigningKey(state.ip, state.identityIndex, entry.credNumber).toString('hex');
  return {
    name,
    address: entry.address,
    accountAddress: AccountAddress.fromBase58(entry.address),
    signingKey,
    signer: buildBasicAccountSigner(signingKey),
  };
}
