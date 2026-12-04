// The guard for a shop that is paid on an EVM chain (Ethereum Sepolia).
// The payer there is an Ethereum address, not a Concordium account. This finds the agent that address
// is linked to on Concordium, then applies exactly the rules a Concordium shop applies: `checkAgent`.
// It decides only; taking the payment on the EVM chain is the shop's own x402 setup.
import type { RequestHandler } from 'express';
import { decodeHeader, encodeHeader } from '@jellybean/concordium';
import { agentOfEthAddress, evmRequirements, normalAddress, payerOf, type EvmPayment } from '@jellybean/evm';
import { checkAgent, post, sendRefusal, type Decision, type GuardConfig, type Item, type RefusalReason } from './index.ts';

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

/** What a shop adds to its guard settings to be paid in USDC on an EVM chain. */
export interface EvmSellConfig {
  /** The shop's own address on the EVM chain. USDC is paid here. */
  evmPayTo: string;
  /** The price of an item in USDC units (6 decimals). The parent's limit is still checked against `item.priceMicroCcd`. */
  usdcPrice(item: Item): bigint;
}

/**
 * Express handler for an item priced in USDC on an EVM chain. The same order as `sell`:
 *  - no payment: checks the agent behind the badge and paying address, then answers 402
 *  - with payment: finds the agent from the payment's own signature, checks it again, then has the
 *    facilitator verify and settle. Every refusal is recorded on Concordium, as for a Concordium shop.
 */
export function sellEvm(config: EvmGuardConfig & EvmSellConfig, findItem: (req: Parameters<RequestHandler>[0]) => Item | undefined, deliver: (item: Item) => unknown): RequestHandler {
  return async (req, res) => {
    const item = findItem(req);
    if (!item) return void res.status(404).json({ error: 'not_found' });
    const requirements = evmRequirements(config.evmPayTo, config.usdcPrice(item));
    const no = (decision: Decision) => sendRefusal(res, config, decision as Extract<Decision, { ok: false }>, item);

    const header = req.header('payment-signature');
    if (!header) {
      // Before any payment exists the agent shows its badge and says which address will pay.
      const decision = await checkEvmPayer(req.header('x-payer-address') ?? '', item, config, { badge: req.header('x-agent-badge') });
      if (!decision.ok) return void (await no(decision));
      return void res.status(402).json({ x402Version: 2, error: 'payment_required', accepts: [requirements], item: { id: item.id, name: item.name }, agent: { tokenId: decision.agent.tokenId } });
    }

    const payment = decodeHeader<EvmPayment>(header);
    const payer = await payerOf(payment);
    if (!payment || !payer) return void (await no(refuse('payment_invalid', 'The payment could not be read, or was not signed by the address it names.')));
    // The agent is found from the key that signed the payment, not from anything the buyer typed.
    const decision = await checkEvmPayer(payer.address, item, config, { publicKey: payer.publicKey });
    if (!decision.ok) return void (await no(decision));
    const { agent } = decision;

    const body = { paymentPayload: payment, paymentRequirements: requirements, itemId: item.id };
    const verified = await post<{ isValid: boolean; payer?: string; invalidReason?: string }>(`${config.facilitatorUrl}/evm/verify`, body);
    if (!verified.isValid) return void (await no({ ok: false, reason: 'payment_invalid', detail: `The payment was not valid: ${verified.invalidReason ?? 'unknown'}.`, agent }));
    const settled = await post<{ success: boolean; transaction?: string; auditTransaction?: string; errorReason?: string }>(`${config.facilitatorUrl}/evm/settle`, body);
    if (!settled.success || !settled.transaction) {
      return void (await no({ ok: false, reason: 'settlement_failed', detail: `Settlement failed: ${settled.errorReason ?? 'unknown'}.`, agent }));
    }

    res.setHeader('PAYMENT-RESPONSE', encodeHeader(settled));
    res.json({
      item: { id: item.id, name: item.name },
      delivered: deliver(item),
      receipt: { transaction: settled.transaction, auditTransaction: settled.auditTransaction, payer: payer.address, network: requirements.network, amount: requirements.amount },
    });
  };
}
