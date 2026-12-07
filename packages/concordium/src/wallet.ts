// Dev wallet for testnet: one seed phrase, one identity, many accounts derived from it.
// State lives in .secrets/wallet.json at the repo root (gitignored, mode 0600).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AccountAddress, ConcordiumHdWallet, buildBasicAccountSigner } from '@concordium/web-sdk';
import type { AccountSigner } from '@concordium/web-sdk';
import { simLedger } from './sim.ts';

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
  /**
   * Set when this service does not hold the account's key (a parent's own wallet). A contract call
   * for this account is handed to `external`, which resolves with the transaction hash once the
   * wallet has signed and sent it and the chain has finalized it.
   */
  external?: (built: { contract_address: { index: number; subindex: number }; receive_name: string; parameter_hex: string; suggested_energy: number }) => Promise<string>;
}

/** An account whose key lives in someone's wallet. `send` gets every contract call it has to sign. */
export function externalAccount(address: string, send: NonNullable<Account['external']>): Account {
  const refuse = () => {
    throw new Error('This account signs in its own wallet; the server holds no key for it.');
  };
  return {
    name: `wallet:${address}`,
    address,
    accountAddress: AccountAddress.fromBase58(address),
    get signingKey(): string {
      return refuse();
    },
    get signer(): AccountSigner {
      return refuse();
    },
    external: send,
  };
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
  // An account made inside a demo sandbox.
  const simulated = simLedger()?.accountNamed(name);
  if (simulated) return simulated;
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
