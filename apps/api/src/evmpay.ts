// The facilitator for payments on an EVM chain (test USDC on Ethereum Sepolia).
// A shop sends it a payment an agent signed. It checks the payment, checks on Concordium that the
// payer is a registered agent that is still active, submits the transfer and pays the gas, then
// writes a record on the agent's Concordium account that points to the EVM transaction, so the
// parent's timeline shows the purchase next to the ones made on Concordium.
import { Router } from 'express';
import { RULE_KEYS, getRule, registry, transferWithMemo, type Account } from '@jellybean/concordium';
import { EVM_PAY, agentOfEthAddress, ethBalanceOf, evmAddressUrl, facilitatorEvmAddress, settleEvmPayment, verifyEvmPayment, type EvmPayment, type EvmRequirements } from '@jellybean/evm';

interface Body {
  paymentPayload?: EvmPayment;
  paymentRequirements?: EvmRequirements;
  itemId?: unknown;
}

const ITEM_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

/**
 * `sponsor` writes the Concordium record, through `inOrder` so its transactions keep their order.
 * Mounted under /facilitator, which shops reach without an API key.
 */
export function evmFacilitatorRoutes(sponsor: Account, inOrder: <T>(job: () => Promise<T>) => Promise<T>) {
  const router = Router();
  // One transaction at a time from the gas-paying address, to keep its nonce in order.
  let queue: Promise<unknown> = Promise.resolve();
  const oneAtATime = <T>(job: () => Promise<T>): Promise<T> => {
    const next = queue.then(job, job);
    queue = next.catch(() => undefined);
    return next;
  };

  router.get('/evm/supported', async (_req, res) => {
    const address = facilitatorEvmAddress();
    const gas = await ethBalanceOf(address).then(String, () => null);
    res.json({ kinds: [{ x402Version: 2, scheme: 'exact', network: EVM_PAY.network, asset: EVM_PAY.usdc }], chain: EVM_PAY.name, facilitator: { address, url: evmAddressUrl(address), gasWei: gas } });
  });

  router.post('/evm/verify', async (req, res) => {
    const { paymentPayload, paymentRequirements } = (req.body ?? {}) as Body;
    if (!paymentPayload || !paymentRequirements) return void res.json({ isValid: false, invalidReason: 'malformed' });
    try {
      res.json(await verifyEvmPayment(paymentPayload, paymentRequirements));
    } catch (err) {
      res.json({ isValid: false, invalidReason: String((err as Error).message ?? err).slice(0, 200) });
    }
  });

  router.post('/evm/settle', async (req, res) => {
    const { paymentPayload, paymentRequirements, itemId } = (req.body ?? {}) as Body;
    if (!paymentPayload || !paymentRequirements || typeof itemId !== 'string' || !ITEM_ID.test(itemId)) return void res.json({ success: false, errorReason: 'malformed' });
    try {
      const verified = await verifyEvmPayment(paymentPayload, paymentRequirements);
      if (!verified.isValid) return void res.json({ success: false, errorReason: verified.invalidReason });

      // Gas is only paid for registered agents. The shop checked the rules before asking, but the parent
      // may have paused or revoked the agent since: read again right before sending. A failed read settles nothing.
      const linked = await agentOfEthAddress(verified.payer, { publicKey: verified.publicKey });
      if (!linked) return void res.json({ success: false, errorReason: 'payer_is_not_a_registered_agent' });
      const [status, paused, { agent_wallet }] = await Promise.all([
        registry<{ exists?: boolean; active?: boolean; status?: string }>('is_active', { token_id: linked.tokenId }),
        getRule(linked.tokenId, RULE_KEYS.paused),
        registry<{ agent_wallet: string | null }>('get_agent_wallet', { token_id: linked.tokenId }),
      ]);
      if (!status.exists || status.active !== true || status.status !== 'Active') return void res.json({ success: false, errorReason: 'agent_revoked' });
      if (paused === '1') return void res.json({ success: false, errorReason: 'agent_paused' });

      const transaction = await oneAtATime(() => settleEvmPayment(paymentPayload));

      // The money has moved. The Concordium record is the parent's audit trail; if it cannot be written
      // the sale still stands, and the answer says the record is missing.
      let auditTransaction: string | undefined;
      if (agent_wallet) {
        const memo = { v: 1, t: 'buy', a: linked.tokenId, i: itemId, x: transaction, n: EVM_PAY.network, u: paymentPayload.payload.authorization.value } as const;
        auditTransaction = await inOrder(() => transferWithMemo(sponsor, agent_wallet, 0n, memo)).catch((err) => {
          console.error(`evm: paid ${transaction} but the Concordium record failed:`, (err as Error).message);
          return undefined;
        });
      }
      res.json({ success: true, transaction, network: EVM_PAY.network, payer: verified.payer, tokenId: linked.tokenId, auditTransaction });
    } catch (err) {
      const message = String((err as { shortMessage?: string }).shortMessage ?? (err as Error).message ?? err);
      // The usual cause on a fresh setup: the gas-paying address has no ETH.
      const reason = /insufficient funds|gas required exceeds|exceeds the balance/i.test(message) ? `facilitator_has_no_gas: send Sepolia ETH to ${facilitatorEvmAddress()}` : message.slice(0, 200);
      res.json({ success: false, errorReason: reason });
    }
  });

  return router;
}
