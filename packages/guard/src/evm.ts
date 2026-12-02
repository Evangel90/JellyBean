// The guard for a shop that is paid on an EVM chain (Ethereum Sepolia).
// The payer there is an Ethereum address, not a Concordium account. This finds the agent that address
// is linked to on Concordium, then applies exactly the rules a Concordium shop applies: `checkAgent`.
// It decides only; taking the payment on the EVM chain is the shop's own x402 setup.
import { agentOfEthAddress, normalAddress } from '@jellybean/evm';
import { checkAgent, type Decision, type GuardConfig, type Item, type RefusalReason } from './index.ts';

/** What the payer handed over that lets the shop find its agent. One of these is needed. */
export interface PayerProof {
  /**
   * The payer's public key, 65 bytes hex starting 04. Take it from the signature on the payment
   * (`publicKeyFromSignature` in @jellybean/evm), not from a header the payer typed.
   */
  publicKey?: string;
  /** The badge the payer presented, as on Concordium. It only counts if it is linked to the paying address. */
  badge?: string;
}

/** How the guard finds the agent behind an Ethereum address. The default reads Concordium. */
export interface EvmReader {
  agentOfAddress(address: string, proof: PayerProof): Promise<{ tokenId: string; badge: string | null; address: string } | null>;
}

export const chainEvmReader: EvmReader = {
  agentOfAddress: (address, proof) => agentOfEthAddress(address, { publicKey: proof.publicKey, badge: proof.badge }),
};

export type EvmGuardConfig = GuardConfig & {
  /** Replaces the reader, for tests. */
  evm?: EvmReader;
};

const refuse = (reason: RefusalReason, detail: string): Decision => ({ ok: false, reason, detail });

/**
 * Decides whether the agent paying from `ethAddress` may buy an item. Fails closed.
 * `item.priceMicroCcd` is the price in micro CCD, because the parent's limit on chain is in CCD:
 * a shop that charges in USDC converts its price before asking.
 */
export async function checkEvmPayer(ethAddress: string, item: Item, config: EvmGuardConfig, proof: PayerProof = {}): Promise<Decision> {
  const address = typeof ethAddress === 'string' ? normalAddress(ethAddress) : null;
  if (!address) return refuse('unknown_agent', 'The payer is not an Ethereum address.');
  if (!proof.publicKey && !proof.badge) {
    return refuse('no_badge', 'The payer showed neither a badge nor a signature, so its agent could not be looked up.');
  }

  let linked: Awaited<ReturnType<EvmReader['agentOfAddress']>>;
  try {
    linked = await (config.evm ?? chainEvmReader).agentOfAddress(address, proof);
  } catch (err) {
    const message = String((err as Error).message ?? err);
    return /not found|unknown|invalid|no agent|checksum|base58/i.test(message)
      ? refuse('unknown_agent', 'This payer does not resolve to a registered agent.')
      : refuse('registry_unavailable', 'The Agent Registry could not be reached, so the purchase was not allowed.');
  }
  if (!linked?.badge) {
    return proof.badge
      ? refuse('wrong_wallet', 'This badge is not linked to the Ethereum address that is paying.')
      : refuse('unknown_agent', 'This Ethereum address is not linked to a registered agent.');
  }
  // The reader is trusted to match the address, but a wrong answer here would let anyone borrow an identity.
  if (normalAddress(linked.address) !== address || (proof.badge && linked.badge !== proof.badge)) {
    return refuse('wrong_wallet', 'The agent found is not linked to the Ethereum address that is paying.');
  }
  return checkAgent(linked.badge, item, config);
}
