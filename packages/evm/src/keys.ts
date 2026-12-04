// The agent's Ethereum key. In development this service holds it, like the agent's Concordium key.
// Keys live in evm-keys.json (gitignored, mode 0600) in .secrets, or in a family's own folder when a
// caller names one, and are never returned or logged:
// callers get the address and public key only, and ask this module to sign.
import fs from 'node:fs';
import path from 'node:path';
import { SECRETS_DIR } from '@jellybean/concordium';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';

const keyFile = (dir: string) => path.join(dir, 'evm-keys.json');

interface StoredKey {
  privateKey: `0x${string}`;
  address: string;
}
/** `services` holds keys that belong to no agent: the facilitator that pays gas, and the demo shop's receiving address. */
type KeyFile = { agents: Record<string, StoredKey>; services?: Record<string, StoredKey> };

/** The public half of an agent's Ethereum key. */
export interface EvmKey {
  tokenId: string;
  /** Checksummed address, e.g. 0x46185C43… */
  address: string;
  /** Uncompressed secp256k1 public key: 65 bytes as hex, starting 04, no 0x. This is what the registry stores. */
  publicKey: string;
}

function read(dir: string): KeyFile {
  if (!fs.existsSync(keyFile(dir))) return { agents: {}, services: {} };
  const file = JSON.parse(fs.readFileSync(keyFile(dir), 'utf8')) as Partial<KeyFile>;
  return { agents: file.agents ?? {}, services: file.services ?? {} };
}

function write(file: KeyFile, dir: string): void {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  // Write beside the file and rename, so a reader never sees half a file.
  const tmp = path.join(dir, `.evm-keys.${process.pid}.tmp`);
  fs.writeFileSync(tmp, JSON.stringify(file, null, 2), { mode: 0o600 });
  fs.chmodSync(tmp, 0o600);
  fs.renameSync(tmp, keyFile(dir));
}

const publicOf = (tokenId: string, stored: StoredKey): EvmKey => {
  const signer = privateKeyToAccount(stored.privateKey);
  return { tokenId, address: signer.address, publicKey: signer.publicKey.slice(2) };
};

/** The agent's Ethereum key held here, if there is one. `dir` is the folder holding the key file (default .secrets). */
export function evmKeyOf(tokenId: string, dir = SECRETS_DIR): EvmKey | undefined {
  const stored = read(dir).agents[tokenId];
  return stored ? publicOf(tokenId, stored) : undefined;
}

/** The agent's Ethereum key, created and saved on first use. */
export function loadOrCreateEvmKey(tokenId: string, dir = SECRETS_DIR): EvmKey {
  if (!/^\d+$/.test(tokenId)) throw new Error('The agent number must be digits.');
  const file = read(dir);
  if (!file.agents[tokenId]) {
    const privateKey = generatePrivateKey();
    file.agents[tokenId] = { privateKey, address: privateKeyToAccount(privateKey).address };
    write(file, dir);
  }
  return publicOf(tokenId, file.agents[tokenId]);
}

/** Saves an existing key for an agent (used once to keep the key the spike linked). Refuses to overwrite. */
export function importEvmKey(tokenId: string, privateKey: `0x${string}`, dir = SECRETS_DIR): EvmKey {
  const file = read(dir);
  const next = { privateKey, address: privateKeyToAccount(privateKey).address };
  const held = file.agents[tokenId];
  if (held && held.address !== next.address) throw new Error(`Agent ${tokenId} already has a different Ethereum key here.`);
  file.agents[tokenId] = next;
  write(file, dir);
  return publicOf(tokenId, next);
}

/**
 * Signs bytes with the agent's Ethereum key the way wallets do (EIP-191 personal sign).
 * Returns 65 bytes as hex without 0x: r, s, then v as 27 or 28.
 */
export async function personalSign(tokenId: string, bytesHex: string, dir = SECRETS_DIR): Promise<string> {
  const stored = read(dir).agents[tokenId];
  if (!stored) throw new Error(`No Ethereum key is held for agent ${tokenId}.`);
  if (!/^([0-9a-f]{2})+$/i.test(bytesHex)) throw new Error('The bytes to sign must be hex.');
  const signature = await privateKeyToAccount(stored.privateKey).signMessage({ message: { raw: `0x${bytesHex}` } });
  return signature.slice(2);
}

/**
 * Signs EIP-712 typed data with the agent's Ethereum key (how a USDC payment is authorised).
 * Returns the signature as 0x-prefixed hex: r, s, v.
 */
export async function signTypedDataFor(tokenId: string, typedData: Parameters<ReturnType<typeof privateKeyToAccount>['signTypedData']>[0], dir = SECRETS_DIR): Promise<`0x${string}`> {
  const stored = read(dir).agents[tokenId];
  if (!stored) throw new Error(`No Ethereum key is held for agent ${tokenId}.`);
  return privateKeyToAccount(stored.privateKey).signTypedData(typedData);
}

/** The address of a service key (for example "facilitator"), created and saved on first use. Always in .secrets. */
export function serviceAddress(name: string): string {
  return serviceSigner(name).address;
}

/**
 * The signer for a service key, for sending transactions. Only pay.ts uses it; it is exported so that
 * module can, and must not be handed to a route or logged.
 */
export function serviceSigner(name: string) {
  if (!/^[a-zA-Z][a-zA-Z0-9-]{0,40}$/.test(name)) throw new Error('A service key needs a simple name.');
  const file = read(SECRETS_DIR);
  file.services ??= {};
  if (!file.services[name]) {
    const privateKey = generatePrivateKey();
    file.services[name] = { privateKey, address: privateKeyToAccount(privateKey).address };
    write(file, SECRETS_DIR);
  }
  return privateKeyToAccount(file.services[name].privateKey);
}
