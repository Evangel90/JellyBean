// Linking an agent's Ethereum key to its Concordium identity, and reading that link back.
// The link is two Concordium transactions from the parent (see packages/evm/src/link.ts). Nothing is
// sent on Ethereum, and the agent's Concordium wallet is not changed.
import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { RULE_KEYS, explorerTx, getRule } from '@jellybean/concordium';
import {
  agentOfEthAddress,
  ethKeyOf,
  linkEthKey,
  linkTransactionOf,
  normalAddress,
  sepoliaAddressUrl,
  type LinkProgress,
  type LinkedKey,
} from '@jellybean/evm';
import { EVM_PAY, usdc, usdcBalanceOf } from '@jellybean/evm';
import { cached, clearCache, findAgent, profileOf } from './family.ts';
import { currentFamily, describedAs } from './family-context.ts';
import { canSign, fail, inOrder } from './shared.ts';

interface LinkJob {
  id: string;
  tokenId: string;
  at: number;
  status: 'pending' | 'done' | 'failed';
  step: LinkProgress['step'];
  error?: string;
  result?: Record<string, unknown>;
}

const KEEP_MS = 15 * 60_000;
const validToken = (tokenId: string) => /^\d{1,12}$/.test(tokenId);

export function evmRoutes() {
  const router = Router();
  const parent = currentFamily().owner;
  /** Each family's agents' Ethereum keys are kept in that family's own folder. */
  const keysDir = currentFamily().dir;
  const jobs = new Map<string, LinkJob>();
  const sweep = () => {
    for (const [id, job] of jobs) if (job.status !== 'pending' && Date.now() - job.at > KEEP_MS) jobs.delete(id);
  };
  const runningFor = (tokenId: string) => [...jobs.values()].find((job) => job.tokenId === tokenId && job.status === 'pending');

  /** The transaction that set the link, from the registry's index. The page is fine without it. */
  const linkTx = (tokenId: string) =>
    cached(`evm-tx:${tokenId}`, () => linkTransactionOf(tokenId)).catch((err) => {
      console.error('link transaction unavailable:', (err as Error).message);
      return null;
    });

  const describe = async (tokenId: string, linked: LinkedKey | null) => {
    const transaction = linked ? await linkTx(tokenId) : null;
    return {
      address: linked?.address ?? null,
      explorerUrl: linked ? sepoliaAddressUrl(linked.address) : null,
      chain: linked?.namespace ?? null,
      linkedTransaction: transaction,
      concordiumExplorerUrl: transaction ? explorerTx(transaction) : null,
      // What the address can pay with on the EVM chain: test USDC. Null when that chain did not answer.
      pay: linked ? { chainName: EVM_PAY.name, network: EVM_PAY.network, usdc: await usdcBalanceOf(linked.address).then(usdc, () => null) } : null,
    };
  };

  // Parent: the Ethereum address linked to one of their agents, read from chain.
  router.get('/agents/:tokenId/evm', async (req, res) => {
    const tokenId = req.params.tokenId;
    if (!validToken(tokenId)) return void res.status(400).json({ error: 'invalid_token_id' });
    try {
      const record = await findAgent(tokenId);
      if (!record) return void res.status(404).json({ error: 'not_found' });
      if (record.owner_account !== parent.address) return void res.status(404).json({ error: 'not_your_agent' });
      const linked = await cached(`evm:${tokenId}`, () => ethKeyOf(tokenId));
      const running = runningFor(tokenId);
      res.json({
        tokenId,
        ...(await describe(tokenId, linked)),
        // Whether the linking can be done now: the parent's transactions can be signed (here, or in their wallet).
        canLink: canSign() && record.status === 'Active' && !linked,
        linking: running ? { id: running.id, step: running.step } : null,
      });
    } catch (err) {
      fail(res, err);
    }
  });

  // Parent: create the agent's Ethereum key if needed and link it. Takes two transactions, so it
  // answers 202 with a ticket; the page asks for the outcome below.
  router.post('/agents/:tokenId/evm/link', async (req, res) => {
    const tokenId = req.params.tokenId;
    if (!validToken(tokenId)) return void res.status(400).json({ error: 'invalid_token_id' });
    if (!canSign()) return void res.status(403).json({ error: 'parent_key_not_held_here' });
    try {
      const record = await findAgent(tokenId);
      if (!record) return void res.status(404).json({ error: 'not_found' });
      if (record.owner_account !== parent.address) return void res.status(403).json({ error: 'not_your_agent' });
      if (record.status !== 'Active') return void res.status(409).json({ error: 'agent_revoked' });
    } catch (err) {
      return void fail(res, err);
    }

    sweep();
    const running = runningFor(tokenId);
    if (running) return void res.status(202).json({ status: 'pending', id: running.id, step: running.step });

    const job: LinkJob = { id: randomUUID(), tokenId, at: Date.now(), status: 'pending', step: 'checking' };
    jobs.set(job.id, job);
    // Two transactions from the parent; in a wallet both prompts carry this label.
    void inOrder(parent.address, () =>
      describedAs(`Link an Ethereum key to ${profileOf(tokenId).agent}`, () => linkEthKey({ owner: parent, tokenId, keysDir }, (progress) => void (job.step = progress.step))),
    )
      .then(async (result) => {
        clearCache();
        const transaction = result.transactions.linkAgent ?? (await linkTx(tokenId));
        job.result = {
          address: result.address,
          explorerUrl: sepoliaAddressUrl(result.address),
          chain: result.namespace,
          changed: result.changed,
          linkedTransaction: transaction,
          concordiumExplorerUrl: transaction ? explorerTx(transaction) : null,
          keyTransaction: result.transactions.bindKey ?? null,
          keyExplorerUrl: result.transactions.bindKey ? explorerTx(result.transactions.bindKey) : null,
        };
        job.status = 'done';
        job.step = 'done';
      })
      .catch((err) => {
        console.error('evm link failed:', err);
        // A first transaction may have gone through before the failure; reads must not stay stale.
        clearCache();
        job.status = 'failed';
        job.error = String((err as Error).message ?? err);
      })
      .finally(() => void (job.at = Date.now()));
    res.status(202).json({ status: 'pending', id: job.id, step: job.step });
  });

  // The outcome of a link started above. Kept for 15 minutes after it ends.
  router.get('/agents/:tokenId/evm/link/:id', (req, res) => {
    const job = jobs.get(req.params.id);
    if (!job || job.tokenId !== req.params.tokenId) return void res.status(404).json({ error: 'unknown_link' });
    if (job.status === 'pending') return void res.json({ status: 'pending', step: job.step });
    if (job.status === 'failed') return void res.json({ status: 'failed', step: job.step, error: job.error });
    res.json({ status: 'done', result: job.result });
  });

  // Public: what a shop on an EVM chain reads for the address that is paying it. The same facts a
  // Concordium shop reads for a badge: no names, no owner.
  // The registry is keyed by public key, so the shop passes the payer's key (?publicKey=, recovered
  // from the payment signature) or the badge it was shown (?badge=). With neither, only the agents of
  // this service's own family are searched.
  router.get('/evm/:address', async (req, res) => {
    const address = normalAddress(req.params.address.trim());
    if (!address) return void res.status(400).json({ error: 'invalid_address' });
    const publicKey = typeof req.query.publicKey === 'string' ? req.query.publicKey.replace(/^0x/, '') : undefined;
    const badge = typeof req.query.badge === 'string' ? req.query.badge.trim() : undefined;
    if (publicKey !== undefined && !/^04[0-9a-fA-F]{128}$/.test(publicKey)) return void res.status(400).json({ error: 'invalid_public_key' });
    if (badge !== undefined && !/^[1-9A-HJ-NP-Za-km-z]{10,60}$/.test(badge)) return void res.status(400).json({ error: 'invalid_badge' });
    try {
      const hints = publicKey ? { publicKey } : badge ? { badge } : { owner: parent.address };
      const linked = await cached(`evm-of:${address}:${publicKey ?? badge ?? ''}`, () =>
        agentOfEthAddress(address, hints).catch((err) => {
          // A mistyped badge fails its checksum; that is "not linked", not an outage.
          if (/checksum|base58|invalid|not found/i.test(String((err as Error).message))) return null;
          throw err;
        }),
      );
      if (!linked) return void res.status(404).json({ error: 'not_linked', address });
      const [ageBand, cap, paused, adultProof, link] = await Promise.all([
        cached(`evm-rule:${linked.tokenId}:band`, () => getRule(linked.tokenId, RULE_KEYS.ageBand)),
        cached(`evm-rule:${linked.tokenId}:cap`, () => getRule(linked.tokenId, RULE_KEYS.maxPerPurchase)),
        cached(`evm-rule:${linked.tokenId}:paused`, () => getRule(linked.tokenId, RULE_KEYS.paused)),
        cached(`evm-rule:${linked.tokenId}:adult`, () => getRule(linked.tokenId, RULE_KEYS.adultProof)),
        describe(linked.tokenId, linked),
      ]);
      res.json({
        ...link,
        tokenId: linked.tokenId,
        badge: linked.badge,
        status: linked.status !== 'Active' ? 'revoked' : paused === '1' ? 'paused' : 'active',
        verifiedAdult: Boolean(adultProof),
        adultProof: adultProof || null,
        ageBand,
        maxPerPurchaseMicroCcd: cap && /^\d+$/.test(cap) ? cap : null,
        chains: ['concordium', linked.namespace],
      });
    } catch (err) {
      fail(res, err);
    }
  });

  return router;
}
