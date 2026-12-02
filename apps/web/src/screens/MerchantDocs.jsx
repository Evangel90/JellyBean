'use client';
// Guide for shops: how to put the JellyBean guard in front of a priced route.
// The code and the refusal reasons mirror packages/guard/src/index.ts; keep them in step with it.
import Link from 'next/link';
import { useState } from 'react';
import { Logo } from '@/components/Logo';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useTheme } from '@/lib/theme';

const DEMO_BADGE = 'JyP9Vd7z2nNJMgAatVwM3';

const CODE = `import express from 'express';
import { sell, type GuardConfig, type Item } from '@jellybean/guard';

const items: Item[] = [
  { id: 'book-001', name: 'The Money Tree', priceMicroCcd: 1_000_000n },
  { id: 'game-13', name: 'Space Raiders', priceMicroCcd: 1_500_000n, minAge: 13 },
];

const config: GuardConfig = {
  payTo: process.env.SHOP_ADDRESS,             // account that receives payment
  facilitatorUrl: process.env.FACILITATOR_URL, // x402 facilitator: verifies, sponsors, settles
  signer: {                                    // signs refusal reports so they are recorded on chain
    address: process.env.SHOP_ADDRESS,
    signingKey: process.env.SHOP_SIGNING_KEY,
  },
  requireAdultProof: true,                     // refuse agents with no 18+ proof behind them
};

const app = express();

app.get(
  '/buy/:id',
  sell(
    config,
    (req) => items.find((item) => item.id === req.params.id), // findItem
    (item) => ({ thanks: \`Enjoy \${item.name}\` }),              // deliver, after settlement
  ),
);`;

const CONFIG = [
  ['payTo', 'string', 'The Concordium account that receives payment.'],
  ['facilitatorUrl', 'string', 'Base URL of the x402 facilitator that verifies, sponsors and settles the payment.'],
  ['signer', '{ address, signingKey }', 'Optional. Your account and its signing key. Refusal reports are signed with it; without it a refusal still reaches the buyer but is not recorded on chain.'],
  ['requireAdultProof', 'boolean', 'Optional. When true, agents whose owner has no recorded 18+ proof are refused.'],
];

const FLOW = [
  ['No badge, or the rules say no', '403', '{ refused: true, reason, detail, item, auditTransaction? }'],
  ['Rules pass, no payment yet', '402', '{ x402Version, error: "payment_required", accepts: [requirements], item, agent }'],
  ['Rules pass and the payment settles', '200', '{ item, delivered, receipt: { transaction, payer } }'],
];

const REASONS = [
  ['no_badge', 'Before payment', 'The request had no x-agent-badge header.'],
  ['unknown_agent', 'Before payment', 'The badge does not resolve to a registered agent.'],
  ['revoked', 'Before payment', 'The owner has revoked the agent. It can never pay again.'],
  ['paused', 'Before payment', 'The parent has paused the agent for now.'],
  ['no_adult_proof', 'Before payment', 'You set requireAdultProof and no 18+ proof is recorded behind the agent.'],
  ['age_gate', 'Before payment', 'The item’s minAge is above the lowest age in the agent’s band, or no band is set.'],
  ['over_cap', 'Before payment', 'The price is above the per-purchase limit the parent set, or no limit is set.'],
  ['registry_unavailable', 'Before payment', 'The Agent Registry could not be read. The guard fails closed.'],
  ['bad_memo', 'At payment', 'The payment memo does not name this agent and this item.'],
  ['payment_invalid', 'At payment', 'The payment header could not be read, or the facilitator rejected it.'],
  ['wrong_wallet', 'At payment', 'The payment did not come from the agent’s registered wallet.'],
  ['settlement_failed', 'At payment', 'The facilitator could not settle the payment. Nothing was delivered.'],
];

function CopyCode({ text }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 1500);
    } catch {
      // Clipboard can be blocked; the code can still be selected by hand.
    }
  };
  return (
    <button type="button" className="btn btn-secondary btn-sm" onClick={copy}>
      <span className={`ic ${done ? 'i-check' : 'i-copy'} sm`} aria-hidden="true"></span>
      <span aria-live="polite">{done ? 'Copied' : 'Copy'}</span>
    </button>
  );
}

export default function MerchantDocs() {
  const theme = useTheme();
  return (
    <div className="jb" data-theme={theme} style={{ width: '100%', minHeight: '100dvh' }}>
      <a className="skip" href="#main">Skip to content</a>
      <nav className="pubbar" aria-label="Site">
        <Logo href="/" />
        <span className="t-sm t-3 hide-phone">for shops</span>
        <span className="testnet" style={{ marginLeft: 'auto' }}>Testnet</span>
        <Link className="btn btn-secondary btn-sm hide-phone" href="/store">See a live shop</Link>
        <ThemeToggle />
      </nav>

      <main id="main" className="pubmain" style={{ gap: 'clamp(32px, 5cqi, 56px)' }}>
        <header className="col" style={{ gap: 14, maxWidth: 760 }}>
          <span className="t-label">Guide for shops</span>
          <h1 className="t-h1">Check the badge. Then take the payment.</h1>
          <p className="t-lead">
            A child’s agent shows your shop a badge. The guard reads that agent’s record on Concordium, applies the
            rules its parent wrote there, and only then lets an x402 payment through. If the answer is no, the buyer
            gets a plain reason and the parent sees the refusal on chain.
          </p>
          <div className="row wrap">
            <Link className="btn btn-primary" href={`/check?badge=${DEMO_BADGE}`}><span className="ic i-shield" aria-hidden="true"></span>Check a live badge</Link>
            <Link className="btn btn-secondary show-phone-only" href="/store">See a live shop</Link>
          </div>
        </header>

        <ol className="g3" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {[
            ['Add the guard', <>It is the <span className="t-mono">@jellybean/guard</span> package in this repository (<span className="t-mono">packages/guard</span>). It is not published to npm yet.</>],
            ['Describe what you sell', <>Each item has an id, a name and a price in microCCD. Add <span className="t-mono">minAge</span> to anything with an age limit.</>],
            ['Put sell() on the priced route', <>It checks the badge and the rules, asks for payment, settles it, then calls your <span className="t-mono">deliver</span>.</>],
          ].map(([title, body], i) => (
            <li key={title} className="card col" style={{ gap: 10 }}>
              <span aria-hidden="true" style={{ width: 30, height: 30, borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'var(--brand)', color: 'var(--on-brand)', fontWeight: 700, fontSize: 14 }}>{i + 1}</span>
              <h2 className="t-h4">{title}</h2>
              <p className="t-sm t-2">{body}</p>
            </li>
          ))}
        </ol>

        <section className="col" style={{ gap: 14 }} aria-labelledby="md-code">
          <div className="section-head">
            <h2 className="t-h3" id="md-code">An Express shop, start to finish</h2>
            <CopyCode text={CODE} />
          </div>
          <pre className="code" tabIndex={0} aria-label="Example code"><code>{CODE}</code></pre>
          <p className="t-sm t-2" style={{ maxWidth: '70ch' }}>
            The signature is <span className="t-mono">sell(config, findItem, deliver)</span> and it returns an Express handler.
            The agent sends its badge in the <span className="t-mono">x-agent-badge</span> header and, once it has seen the
            price, its payment in <span className="t-mono">payment-signature</span>. To run the rule check on its own, call{' '}
            <span className="t-mono">checkAgent(badge, item, config)</span>.
          </p>
        </section>

        <div className="g2">
          <section className="card col" style={{ gap: 4 }} aria-labelledby="md-config">
            <h2 className="t-h4" id="md-config">GuardConfig</h2>
            <dl className="deflist">
              {CONFIG.map(([name, type, text]) => (
                <div key={name}>
                  <dt><span className="t-mono" style={{ fontWeight: 650 }}>{name}</span> <span className="t-mono t-3">{type}</span></dt>
                  <dd className="t-sm t-2">{text}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section className="card col" style={{ gap: 4 }} aria-labelledby="md-flow">
            <h2 className="t-h4" id="md-flow">What your route answers</h2>
            <dl className="deflist">
              {FLOW.map(([when, status, body]) => (
                <div key={status}>
                  <dt><span className="age" style={{ marginRight: 8 }}>{status}</span>{when}</dt>
                  <dd className="t-mono t-2" style={{ fontSize: 'var(--fs-xs)', overflowWrap: 'anywhere' }}>{body}</dd>
                </div>
              ))}
            </dl>
            <p className="t-xs t-3" style={{ paddingTop: 10 }}>The agent is checked twice: before the price is quoted and again when the payment arrives.</p>
          </section>
        </div>

        <section className="col" style={{ gap: 14 }} aria-labelledby="md-reasons">
          <div className="col" style={{ gap: 6, maxWidth: 720 }}>
            <h2 className="t-h3" id="md-reasons">Every reason the guard can refuse</h2>
            <p className="t-2">
              A refusal answers <span className="t-mono">403</span> with one of these in <span className="t-mono">reason</span> and
              a sentence in <span className="t-mono">detail</span>. Nothing is charged. When the agent is known and you gave
              a <span className="t-mono">signer</span>, the refusal is also written to the chain, where the parent reads it.
            </p>
          </div>
          <div className="card flat reasons" role="table" aria-label="Refusal reasons">
            <div role="row" className="reasons-head">
              <span role="columnheader">Reason</span><span role="columnheader">When</span><span role="columnheader">What it means</span>
            </div>
            {REASONS.map(([code, when, text]) => (
              <div role="row" key={code}>
                <span role="cell" className="t-mono" style={{ fontWeight: 650 }}>{code}</span>
                <span role="cell" className="t-xs t-3">{when}</span>
                <span role="cell" className="t-sm t-2">{text}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="card pad-lg row wrap between" style={{ gap: 20, background: 'var(--brand-soft)', borderColor: 'transparent', boxShadow: 'none' }}>
          <div className="col" style={{ gap: 6, flex: '1 1 320px' }}>
            <h2 className="t-h3">See it working on the test network</h2>
            <p className="t-2">The badge check reads a real agent from the Concordium Agent Registry. Kite &amp; Pebble is a shop running this guard.</p>
          </div>
          <div className="row wrap">
            <Link className="btn btn-primary" href={`/check?badge=${DEMO_BADGE}`}>Check a live badge</Link>
            <Link className="btn btn-secondary" href="/store">Visit Kite &amp; Pebble</Link>
          </div>
        </section>
      </main>
    </div>
  );
}
