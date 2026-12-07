// Routes for families that sign with the parent's own wallet: checking a sign-in signature,
// setting a family up, and the queue of transactions waiting for the wallet.
import { demoStatus } from './demostatus.ts';
import { Router } from 'express';
import { balanceOf, explorerAccount, verifyAccountSignature } from '@jellybean/concordium';
import { DEMO, answerWallet, currentFamily, family, familyIdOf } from './family-context.ts';
import { fail } from './shared.ts';

/** Mounted once, outside any family: it is how a family comes to exist. */
export function walletAuthRoutes() {
  const router = Router();

  // The web app made up `message` and the wallet signed it. True only if that account signed it.
  router.post('/auth/verify-signature', async (req, res) => {
    const { address, message, signature } = (req.body ?? {}) as { address?: unknown; message?: unknown; signature?: unknown };
    if (typeof address !== 'string' || typeof message !== 'string' || !signature || message.length > 600) return void res.status(400).json({ error: 'invalid_request' });
    const id = familyIdOf({ headers: { 'x-jb-family': address } });
    if (!id || id === DEMO) return void res.status(400).json({ error: 'invalid_address' });
    try {
      if (!(await verifyAccountSignature(address, message, signature))) return void res.status(401).json({ error: 'signature_not_valid' });
      // First sign-in creates the family's jar account, so everything is ready when the pages load.
      const who = await family(id);
      res.json({ ok: true, address, jar: who.jar.address });
    } catch (err) {
      fail(res, err);
    }
  });

  return router;
}

/** Mounted per family. */
export function walletRoutes() {
  const router = Router();

  // Who is signed in, and how they sign.
  router.get('/families/me', async (_req, res) => {
    const who = currentFamily();
    // The parent's wallet pays the fee for what it signs, so the page warns when it cannot. Null when the chain did not answer.
    const balance = await balanceOf(who.owner.address).then((micro) => micro.toString(), () => null);
    res.json({
      id: who.id,
      demo: who.demo,
      /** A demo sandbox: a visitor's private copy of the demo family, where every transaction is simulated. */
      sandbox: Boolean(who.sandbox),
      /** In a sandbox: why the live demo could not be used when it was opened (empty when the visitor chose the sandbox). */
      ...(who.sandbox ? { liveDemo: await demoStatus() } : {}),
      /** 'server': this server signs for the parent (demo). 'wallet': the parent's wallet signs. */
      signing: who.demo ? 'server' : 'wallet',
      parent: { address: who.owner.address, url: explorerAccount(who.owner.address), balanceMicroCcd: balance },
      jar: { address: who.jar.address, url: explorerAccount(who.jar.address) },
    });
  });

  // What the parent's wallet is being asked to sign right now. The parent pages poll this.
  router.get('/wallet/pending', (_req, res) => {
    const who = currentFamily();
    res.json({ pending: [...who.pending.values()].map(({ id, label, call, askedAt }) => ({ id, label, call, askedAt })) });
  });

  // The wallet's answer: `{ transaction }` once sent, or `{ rejected: true }`.
  router.post('/wallet/pending/:id', async (req, res) => {
    const result = await answerWallet(currentFamily(), req.params.id, (req.body ?? {}) as { transaction?: unknown; rejected?: unknown });
    res.status(result.ok ? 200 : result.error === 'unknown_request' ? 404 : result.error === 'declined' ? 200 : 422).json(result);
  });

  return router;
}
