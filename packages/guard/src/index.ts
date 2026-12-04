// JellyBean merchant guard.
// A merchant puts this in front of a priced route. Before taking an x402 payment it reads the paying
// agent's record from the Concordium Agent Registry and applies the rules the parent wrote there.
// It needs no access to JellyBean's database: everything it decides on comes from the chain.
import type { Request, RequestHandler, Response } from 'express';
import type { PaymentPayload, PaymentRequirements } from '@x402/core/types';
import {
  RULE_KEYS,
  X402_VERSION,
  buildRequirements,
  checkAdultProof,
  decodeHeader,
  encodeHeader,
  getRule,
  memoFromPayment,
  registry,
  signRefusal,
  type RefusalSigner,
  type TransactionReader,
} from '@jellybean/concordium';

export interface Item {
  id: string;
  name: string;
  priceMicroCcd: bigint;
  /** Minimum age to buy. Omit for items with no age gate. */
  minAge?: number;
}

export type RefusalReason =
  | 'no_badge'
  | 'unknown_agent'
  | 'revoked'
  | 'paused'
  | 'no_adult_proof'
  | 'age_gate'
  | 'over_cap'
  | 'wrong_wallet'
  | 'bad_memo'
  | 'payment_invalid'
  | 'settlement_failed'
  | 'registry_unavailable';

export interface AgentRecord {
  tokenId: string;
  badge: string;
  owner: string;
  wallet: string | null;
  ageBand: string | null;
  maxPerPurchase: bigint | null;
}

export type Decision = { ok: true; agent: AgentRecord } | { ok: false; reason: RefusalReason; detail: string; agent?: AgentRecord };

/** How the guard reads the Agent Registry. The default reads the chain through Concordium's registry service. */
export interface RegistryReader {
  /** The agent record behind a badge. Throws if the badge is unknown or the registry cannot be reached. */
  agentByBadge(badge: string): Promise<{ token_id?: string | number; owner_account?: string; agent_wallet?: string | null; status?: string } | null | undefined>;
  /** One rule from the agent's on-chain record, or null if it is not set. */
  getRule(tokenId: string, key: string): Promise<string | null>;
  /**
   * Reads a final transaction by hash, to check the attestation an agent's adult proof points to.
   * Resolves to null if there is no such transaction and throws if the chain cannot be read.
   * Left out, the guard reads the chain node and remembers each final transaction it has read.
   */
  readTransaction?: TransactionReader;
}

export const chainRegistry: RegistryReader = {
  agentByBadge: (badge) => registry('agent_by_token_address', { token_address: badge }),
  getRule: (tokenId, key) => getRule(tokenId, key),
};

export interface GuardConfig {
  /** Account that receives payment. */
  payTo: string;
  /** Base URL of the x402 facilitator that verifies, sponsors and settles payments. */
  facilitatorUrl: string;
  /**
   * Refuse agents with no verified adult behind them. The agent's `jb.adultProof` rule must be the hash
   * of a transaction, sent by one of `trustedVerifiers`, that names the agent's current owner account.
   * A value the owner made up, or one copied from another family's agent, is refused.
   */
  requireAdultProof?: boolean;
  /**
   * Verifier accounts whose attestations this shop accepts. Default: JellyBean's verifier
   * (`JELLYBEAN_VERIFIER` from `@jellybean/concordium`). An empty list accepts nobody.
   */
  trustedVerifiers?: readonly string[];
  /**
   * Accept attestations marked `dev-simulated`, which were written without any 18+ proof so the flow
   * can be tested on testnet. Off by default. A shop taking real money must leave it off.
   */
  allowSimulatedProof?: boolean;
  /**
   * The merchant's own account address and signing key. Refusal reports are signed with it, and the
   * facilitator only records signed reports. Without it refusals are still returned to the buyer but
   * are not recorded on chain.
   */
  signer?: RefusalSigner;
  /** Replaces the registry reader, for tests. */
  registry?: RegistryReader;
}

const refuse = (reason: RefusalReason, detail: string, agent?: AgentRecord): Decision => ({ ok: false, reason, detail, agent });

/** Lowest age in a band such as "8-12". Age gates use the lowest age, so a band never over-qualifies. */
export function minAgeOfBand(band: string | null): number | null {
  const match = band?.match(/^(\d{1,2})(?:-\d{1,2})?$/);
  return match ? Number(match[1]) : null;
}

/** Decides whether the agent behind a badge may buy an item. Reads only on-chain data. Fails closed. */
export async function checkAgent(badge: string | undefined, item: Item, config: GuardConfig): Promise<Decision> {
  if (!badge) return refuse('no_badge', 'No agent badge was presented.');
  const reader = config.registry ?? chainRegistry;

  let record: Awaited<ReturnType<RegistryReader['agentByBadge']>>;
  try {
    record = await reader.agentByBadge(badge);
  } catch (err) {
    const message = String((err as Error).message ?? err);
    return /not found|unknown|invalid|no agent/i.test(message)
      ? refuse('unknown_agent', 'This badge does not resolve to a registered agent.')
      : refuse('registry_unavailable', 'The Agent Registry could not be reached, so the purchase was not allowed.');
  }
  const tokenId = record?.token_id != null ? String(record.token_id) : undefined;
  if (!tokenId || !record?.owner_account) return refuse('unknown_agent', 'This badge does not resolve to a registered agent.');

  let paused: string | null, ageBand: string | null, cap: string | null, adultProof: string | null;
  try {
    [paused, ageBand, cap, adultProof] = await Promise.all([
      reader.getRule(tokenId, RULE_KEYS.paused),
      reader.getRule(tokenId, RULE_KEYS.ageBand),
      reader.getRule(tokenId, RULE_KEYS.maxPerPurchase),
      reader.getRule(tokenId, RULE_KEYS.adultProof),
    ]);
  } catch {
    return refuse('registry_unavailable', 'The agent\'s rules could not be read, so the purchase was not allowed.');
  }

  const agent: AgentRecord = {
    tokenId,
    badge,
    owner: record.owner_account,
    wallet: record.agent_wallet ?? null,
    ageBand,
    maxPerPurchase: cap && /^\d+$/.test(cap) ? BigInt(cap) : null,
  };

  if (record.status !== 'Active') return refuse('revoked', 'This agent has been revoked by its owner.', agent);
  if (paused === '1') return refuse('paused', 'This agent is paused by its parent.', agent);
  if (config.requireAdultProof) {
    // The rule is only a pointer. What counts is the transaction it points to, read from chain: who
    // sent it and which account it names. Checked against the owner as it is now, so an agent that
    // changed hands does not keep the previous owner's proof.
    const proof = await checkAdultProof(adultProof, agent.owner, {
      trustedVerifiers: config.trustedVerifiers,
      allowSimulatedProof: config.allowSimulatedProof,
      read: reader.readTransaction,
    });
    if (!proof.ok) {
      return proof.problem === 'chain_unreachable'
        ? refuse('registry_unavailable', 'The adult proof could not be checked on chain, so the purchase was not allowed.', agent)
        : refuse('no_adult_proof', `No verified adult is recorded behind this agent. ${proof.detail}`, agent);
    }
  }
  if (item.minAge != null) {
    const age = minAgeOfBand(ageBand);
    if (age == null || age < item.minAge) {
      return refuse('age_gate', `This item is for ages ${item.minAge}+ and the agent's age band is ${ageBand ?? 'not set'}.`, agent);
    }
  }
  if (agent.maxPerPurchase == null || item.priceMicroCcd > agent.maxPerPurchase) {
    return refuse('over_cap', 'The price is above the per-purchase limit set by the parent.', agent);
  }
  return { ok: true, agent };
}

let cachedExtra: { url: string; extra: Record<string, unknown> } | undefined;
async function facilitatorExtra(url: string): Promise<Record<string, unknown>> {
  if (cachedExtra?.url === url) return cachedExtra.extra;
  const supported = (await (await fetch(`${url}/supported`)).json()) as { kinds: { extra?: Record<string, unknown> }[] };
  const extra = supported.kinds[0]?.extra ?? {};
  cachedExtra = { url, extra };
  return extra;
}

export async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return (await res.json()) as T;
}

/** Records a refusal on chain through the facilitator's audit endpoint. Never blocks the response on failure. */
async function reportRefusal(config: GuardConfig, decision: Extract<Decision, { ok: false }>, item: Item): Promise<string | undefined> {
  if (!decision.agent || !config.signer) return undefined;
  try {
    const report = signRefusal(config.signer, { tokenId: decision.agent.tokenId, itemId: item.id, reason: decision.reason });
    const res = await post<{ transaction?: string }>(`${config.facilitatorUrl}/audit/refusal`, report);
    return res.transaction;
  } catch {
    return undefined;
  }
}

export async function sendRefusal(res: Response, config: GuardConfig, decision: Extract<Decision, { ok: false }>, item: Item) {
  const auditTransaction = await reportRefusal(config, decision, item);
  res.status(403).json({ refused: true, reason: decision.reason, detail: decision.detail, item: { id: item.id, name: item.name }, auditTransaction });
}

/**
 * Express handler for a priced item.
 *  - no payment header: checks the agent, then answers 402 with payment requirements
 *  - with payment header: checks again, verifies and settles through the facilitator, then delivers
 */
export function sell(config: GuardConfig, findItem: (req: Request) => Item | undefined, deliver: (item: Item) => unknown): RequestHandler {
  return async (req, res) => {
    const item = findItem(req);
    if (!item) return void res.status(404).json({ error: 'not_found' });

    const decision = await checkAgent(req.header('x-agent-badge'), item, config);
    if (!decision.ok) return void (await sendRefusal(res, config, decision, item));
    const { agent } = decision;

    const requirements: PaymentRequirements = await buildRequirements(await facilitatorExtra(config.facilitatorUrl), {
      payTo: config.payTo,
      amountMicroCcd: item.priceMicroCcd,
    });

    const header = req.header('payment-signature');
    if (!header) {
      return void res.status(402).json({
        x402Version: X402_VERSION,
        error: 'payment_required',
        accepts: [requirements],
        item: { id: item.id, name: item.name },
        agent: { tokenId: agent.tokenId },
      });
    }

    const payment = decodeHeader<PaymentPayload>(header);
    if (!payment) return void (await sendRefusal(res, config, refuse('payment_invalid', 'The payment header could not be read.', agent) as any, item));

    // The memo is the audit trail the parent reads. It must describe this purchase by this agent.
    const memo = memoFromPayment(payment);
    if (!memo || memo.t !== 'buy' || memo.a !== agent.tokenId || memo.i !== item.id) {
      return void (await sendRefusal(res, config, refuse('bad_memo', 'The payment memo does not describe this purchase.', agent) as any, item));
    }

    const verified = await post<{ isValid: boolean; payer?: string; invalidReason?: string }>(`${config.facilitatorUrl}/verify`, {
      paymentPayload: payment,
      paymentRequirements: requirements,
    });
    if (!verified.isValid) {
      return void (await sendRefusal(res, config, refuse('payment_invalid', `The payment was not valid: ${verified.invalidReason ?? 'unknown'}.`, agent) as any, item));
    }
    if (!agent.wallet || verified.payer !== agent.wallet) {
      return void (await sendRefusal(res, config, refuse('wrong_wallet', 'The payment did not come from the agent\'s registered wallet.', agent) as any, item));
    }

    const settled = await post<{ success: boolean; transaction?: string; errorReason?: string }>(`${config.facilitatorUrl}/settle`, {
      paymentPayload: payment,
      paymentRequirements: requirements,
    });
    if (!settled.success || !settled.transaction) {
      return void (await sendRefusal(res, config, refuse('settlement_failed', `Settlement failed: ${settled.errorReason ?? 'unknown'}.`, agent) as any, item));
    }

    res.setHeader('PAYMENT-RESPONSE', encodeHeader(settled));
    res.json({ item: { id: item.id, name: item.name }, delivered: deliver(item), receipt: { transaction: settled.transaction, payer: verified.payer } });
  };
}

// Payers on EVM chains: resolve the Ethereum key to its agent, then apply the same checks.
export * from './evm.ts';
