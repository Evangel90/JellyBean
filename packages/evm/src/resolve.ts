// Reading the link between an Ethereum key and a registered agent. Everything here comes from
// Concordium (through the registry service); the local key file is never consulted.
//
// How the link is stored on chain:
//  1. The external key registry (CIS-8, contract 12801 on testnet) records "this secp256k1 public key
//     is controlled by this Concordium account". It only accepts that with a signature from the key.
//  2. The agent's record in the Agent Registry (contract 12802) carries an `external_reference` that
//     points at that key. Only the agent's owner can set it, and only to a key the owner has bound.
// The agent's Concordium paying wallet (`agent_wallet`) is a separate field and is not touched.
import { registry } from '@jellybean/concordium';
import { getAddress, hashMessage, isAddress, recoverPublicKey } from 'viem';
import { publicKeyToAddress } from 'viem/accounts';

/** Ethereum Sepolia, as a CAIP-2 chain id. The key is registered under this namespace. */
export const EVM_NAMESPACE = process.env.JB_EVM_NAMESPACE ?? 'eip155:11155111';
export const EVM_KEY_TYPE = 'secp256k1-uncompressed';
export const EVM_PROOF_SCHEME = 'ethereum-personal-sign';
/** The external key registry on Concordium testnet. */
export const CIS8_CONTRACT = { index: Number(process.env.JB_CIS8_INDEX ?? 12801), subindex: 0 };

export const sepoliaAddressUrl = (address: string) => `https://sepolia.etherscan.io/address/${address}`;

export interface ExternalKey {
  namespace: string;
  key_type: string;
  public_key_hex: string;
}
export interface ExternalReference {
  contract_address: { index: number; subindex: number };
  kind: string;
  key?: ExternalKey;
}
export interface AgentWithReference {
  token_id: string | number;
  token_address?: string;
  owner_account: string;
  agent_wallet: string | null;
  status: string;
  registered_at?: string;
  external_reference?: ExternalReference | null;
}
interface KeyRegistration {
  owner: string;
  status: string;
  proof_scheme?: string;
  last_updated?: string;
}

/** One registry tool call. Replaced in tests. */
export type RegistryCall = <T = any>(tool: string, args?: Record<string, unknown>) => Promise<T>;

export const externalKey = (publicKey: string, namespace = EVM_NAMESPACE): ExternalKey => ({
  namespace,
  key_type: EVM_KEY_TYPE,
  public_key_hex: publicKey.replace(/^0x/, '').toLowerCase(),
});

export const externalReference = (publicKey: string, namespace = EVM_NAMESPACE): ExternalReference => ({
  contract_address: CIS8_CONTRACT,
  kind: 'Cis8',
  key: externalKey(publicKey, namespace),
});

/** The Ethereum address of an uncompressed public key (65 bytes hex starting 04). Null if it is not one. */
export function addressOfPublicKey(publicKey: string): string | null {
  const hex = publicKey.replace(/^0x/, '').toLowerCase();
  if (!/^04[0-9a-f]{128}$/.test(hex)) return null;
  return publicKeyToAddress(`0x${hex}`);
}

/** Checksummed form of an address, or null if it is not an Ethereum address. */
export function normalAddress(address: string): string | null {
  return typeof address === 'string' && isAddress(address, { strict: false }) ? getAddress(address) : null;
}

/** An agent's linked Ethereum key as the chain records it. */
export interface LinkedKey {
  tokenId: string;
  badge: string | null;
  address: string;
  publicKey: string;
  namespace: string;
  /** The Concordium account that owns the agent. */
  owner: string;
  status: string;
}

function linkedKeyOf(record: AgentWithReference | null | undefined): LinkedKey | null {
  const ref = record?.external_reference;
  if (!record || !ref?.key || ref.kind !== 'Cis8') return null;
  if (ref.contract_address?.index !== CIS8_CONTRACT.index || ref.contract_address?.subindex !== CIS8_CONTRACT.subindex) return null;
  if (!ref.key.namespace.startsWith('eip155:') || ref.key.key_type !== EVM_KEY_TYPE) return null;
  const address = addressOfPublicKey(ref.key.public_key_hex);
  if (!address) return null;
  return {
    tokenId: String(record.token_id),
    badge: record.token_address ?? null,
    address,
    publicKey: ref.key.public_key_hex.toLowerCase(),
    namespace: ref.key.namespace,
    owner: record.owner_account,
    status: record.status,
  };
}

/** The Ethereum key linked to an agent, read from chain. Null if none is linked. */
export async function ethKeyOf(tokenId: string | number, call: RegistryCall = registry): Promise<LinkedKey | null> {
  return linkedKeyOf(await call<AgentWithReference | null>('agent_of', { token_id: String(tokenId) }));
}

/** The Ethereum address linked to an agent, read from chain. Null if none is linked. */
export async function ethAddressOf(tokenId: string | number, call: RegistryCall = registry): Promise<string | null> {
  return (await ethKeyOf(tokenId, call))?.address ?? null;
}

/**
 * The agent an Ethereum public key is linked to. Two chain reads that must agree: the agent's record
 * points at the key, and the key registry says the agent's owner controls the key right now.
 */
export async function agentOfEthKey(publicKey: string, call: RegistryCall = registry, namespace = EVM_NAMESPACE): Promise<LinkedKey | null> {
  if (!addressOfPublicKey(publicKey)) return null;
  const [record, registration] = await Promise.all([
    call<AgentWithReference | null>('agent_by_external_reference', { external_reference: externalReference(publicKey, namespace) }),
    call<KeyRegistration | null>('owner_of_key', { external_key: externalKey(publicKey, namespace) }),
  ]);
  const linked = linkedKeyOf(record);
  if (!linked || !registration) return null;
  if (registration.status !== 'Active' || registration.owner !== linked.owner) return null;
  return linked;
}

export interface AddressHints {
  /**
   * The payer's public key (65 bytes hex starting 04). A shop recovers it from the signature on the
   * payment it was just handed, so it never has to trust a key the payer merely claims.
   */
  publicKey?: string;
  /** The agent's badge, if the payer presented one. */
  badge?: string;
  /** Look through the agents this Concordium account owns. */
  owner?: string;
}

/**
 * The agent an Ethereum address belongs to, from chain.
 *
 * The registry is keyed by public key, not by address, and an address cannot be turned back into a
 * key. So one of three things narrows the search: the payer's public key (one lookup), the badge the
 * payer presented (one lookup), or an owner account whose agents are checked one by one.
 * Returns null when the address is not linked to any agent found that way.
 */
export async function agentOfEthAddress(address: string, hints: AddressHints = {}, call: RegistryCall = registry): Promise<LinkedKey | null> {
  const wanted = normalAddress(address);
  if (!wanted) return null;

  if (hints.publicKey) {
    // A key that does not hash to this address says nothing about it.
    if (addressOfPublicKey(hints.publicKey) !== wanted) return null;
    return agentOfEthKey(hints.publicKey, call);
  }

  const confirm = async (linked: LinkedKey | null) => {
    if (!linked || linked.address !== wanted) return null;
    // Same double check as agentOfEthKey: the owner must still control the key.
    const again = await agentOfEthKey(linked.publicKey, call, linked.namespace);
    return again && again.tokenId === linked.tokenId ? again : null;
  };

  if (hints.badge) {
    return confirm(linkedKeyOf(await call<AgentWithReference | null>('agent_by_token_address', { token_address: hints.badge })));
  }

  if (hints.owner) {
    const owned = await call<{ agents?: { token_id: string | number }[] }>('agents_by_owner', { owner_account: hints.owner });
    for (const { token_id } of owned.agents ?? []) {
      const found = await confirm(await ethKeyOf(token_id, call));
      if (found) return found;
    }
  }
  return null;
}

/**
 * The public key that made an Ethereum signature, as the 65-byte hex the registry uses.
 * `hash` is the 32-byte digest that was signed: for an x402 payment on an EVM chain that is the
 * EIP-712 hash of the transfer authorisation, so a shop gets the payer's key from the payment itself.
 */
export async function publicKeyFromSignature(hash: string, signature: string): Promise<string> {
  const with0x = (hex: string) => (hex.startsWith('0x') ? hex : `0x${hex}`) as `0x${string}`;
  return (await recoverPublicKey({ hash: with0x(hash), signature: with0x(signature) })).slice(2).toLowerCase();
}

/** Same, for a plain text message signed with personal sign (EIP-191), e.g. a login challenge. */
export const publicKeyFromSignedMessage = (message: string, signature: string) => publicKeyFromSignature(hashMessage(message), signature);
