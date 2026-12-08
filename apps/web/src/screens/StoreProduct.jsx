'use client';
// Kite & Pebble's product page. The buyer presents an agent; the shop checks its badge and
// on-chain rules, then either takes the payment or says no and records why.
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ageLabel, lookOf, refusalWords } from '@/components/shop/catalogue';
import { buyWithAgent } from '@/components/shop/buy';
import { band, ccd, shortHash, useApi } from '@/lib/live';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useTheme } from '@/lib/theme';

const INK = 'var(--kp-ink)';
const RUST = 'var(--kp-rust)';
const LINE = 'var(--kp-line)';
const SOFT = 'var(--kp-soft)';
const MONO = "500 13px 'JetBrains Mono', monospace";
const pillButton = { minHeight: 44, padding: '0 18px', borderRadius: 999, border: `1px solid ${INK}`, background: 'transparent', color: INK, font: "600 15px 'Work Sans', sans-serif", cursor: 'pointer', display: 'inline-flex', alignItems: 'center', textDecoration: 'none' };

// Errors that happen before any payment is made, in the shop's words.
const BEFORE_PAYMENT = {
  child_mode: 'This device is in child mode, so it can only pay with that child’s own agent. Use the agent number filled in, or leave child mode first.',
  not_found: 'There is no agent with that number. Check it and try again.',
  invalid_token_id: 'That doesn’t look like an agent number. It should be digits only.',
  invalid_request: 'That request could not be read. Please try again.',
  unknown_item: 'We no longer stock this item.',
  not_your_agent: 'On the test network this shop can only take payment from agents in the demo family.',
  agent_key_not_held: 'This agent pays from a wallet the demo can’t sign for, so it can’t pay here yet.',
  agent_keys_not_held_here: 'Paying on an agent’s behalf is switched off on this server.',
  agent_has_no_wallet: 'This agent has no wallet registered, so it can’t pay.',
  agent_has_no_ethereum_key: 'This agent has no Ethereum address linked yet. Its parent or guardian can link one on the agent’s page.',
};

function Mark({ ok }) {
  return (
    <span style={{ width: 44, height: 44, borderRadius: '50%', background: ok ? 'var(--kp-ok-bg)' : 'var(--kp-no-bg)', color: ok ? 'var(--kp-ok)' : 'var(--kp-no)', display: 'grid', placeItems: 'center', flex: 'none' }}>
      <span className={`ic ${ok ? 'i-check' : 'i-x'} lg`} aria-hidden="true"></span>
    </span>
  );
}

function Frame({ children }) {
  const theme = useTheme();
  return (
    <div className="kp" data-theme={theme}>
      <header className="kp-head">
        <Link href="/" className="kp-logo">
          {'Kite '}<span style={{ color: RUST }}>&amp;</span>{' Pebble'}
        </Link>
        <Link href="/store" className="kp-link" style={{ marginLeft: 'auto' }}>← All things</Link>
        <ThemeToggle />
      </header>
      <main style={{ maxWidth: 1240, margin: '0 auto', boxSizing: 'border-box', padding: 'clamp(20px, 4vw, 48px) clamp(16px, 4vw, 56px)', display: 'flex', flexWrap: 'wrap', gap: 'clamp(20px, 4vw, 48px)', alignItems: 'flex-start' }}>{children}</main>
    </div>
  );
}

export default function StoreProduct({ itemId = '', agentId = '' }) {
  const catalogue = useApi('/shops/outside/items');
  const item = catalogue.data?.items?.find((i) => i.id === itemId);

  // The demo family's agent is filled in for a visitor trying the shop. Someone signed in as their own
  // family gets their own first agent instead (or an empty box), never the demo's.
  // A link can name the agent (the demo tour does), which then stays as given.
  const [agentInput, setAgentInput] = useState(agentId || '1628');
  // How to pay: test CCD on Concordium, or test USDC on Ethereum from the agent's linked address.
  const [chain, setChain] = useState('concordium');
  useEffect(() => {
    let live = true;
    // Asked first, so a visitor who is not signed in never makes a call the API would refuse.
    fetch('/sign-in/who')
      .then((res) => (res.ok ? res.json() : null))
      .then((who) => {
        // A child's device can only pay with that child's own agent.
        if (who?.kid && live) setAgentInput(who.kid);
        return who;
      })
      .then((who) => (who?.signedIn && !who.demo && !who.kid ? fetch('/api/children').then((res) => (res.ok ? res.json() : null)) : null))
      .then((body) => {
        const mine = body?.children?.map((child) => child.tokenId);
        if (live && mine) setAgentInput((typed) => (typed === '1628' ? mine[0] ?? '' : typed));
      })
      .catch(() => null);
    return () => {
      live = false;
    };
  }, []);
  const [state, setState] = useState({ phase: 'pay' }); // pay | paying | sold | refused | error
  const sending = useRef(false); // two fast taps on the pay button must start one purchase, not two
  // What the chain says about the agent that was presented; read once there is an answer to explain.
  const tokenId = state.tokenId;
  const facts = useApi(tokenId && (state.phase === 'sold' || state.phase === 'refused') ? `/badge/${tokenId}` : null).data;

  if (!item) {
    const waiting = catalogue.loading && !catalogue.data;
    return (
      <Frame>
        <section style={{ flex: '1 1 min(100%, 340px)', background: 'var(--kp-card)', border: `1px solid ${LINE}`, borderRadius: 14, padding: 24, display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-start' }} aria-live="polite">
          {waiting ? (
            <p role="status" style={{ margin: 0, color: SOFT }}>Fetching this item…</p>
          ) : catalogue.error && !catalogue.data ? (
            <>
              <strong style={{ fontSize: 18 }}>We couldn’t load this item just now.</strong>
              <p style={{ margin: 0, fontSize: 14, color: SOFT }}>{catalogue.error.message}. Please try again in a moment.</p>
              <button type="button" onClick={catalogue.reload} style={pillButton}>Try again</button>
            </>
          ) : (
            <>
              <strong style={{ fontSize: 18 }}>We don’t stock that.</strong>
              <p style={{ margin: 0, fontSize: 14, color: SOFT }}>The link may be old. Have a look at what’s on the shelves today.</p>
              <Link href="/store" style={pillButton}>See all things</Link>
            </>
          )}
        </section>
      </Frame>
    );
  }

  const look = lookOf(item.id, 'store');
  const price = ccd(item.priceMicroCcd);
  // The shop's demo rate: 1 CCD of shelf price is 0.01 USDC.
  const usdcPrice = (Number(item.priceMicroCcd) / 1e8).toFixed(2);
  const onEth = chain === 'ethereum';
  const paying = state.phase === 'paying';
  const agentOk = /^\d{1,12}$/.test(agentInput.trim());

  const pay = async (e) => {
    e.preventDefault();
    if (paying || !agentOk || sending.current) return;
    sending.current = true;
    const id = agentInput.trim();
    setState({ phase: 'paying', tokenId: id });
    try {
      const result = await buyWithAgent(id, item.id, undefined, chain);
      setState({ phase: result.outcome === 'bought' ? 'sold' : 'refused', tokenId: id, result });
    } catch (error) {
      const known = BEFORE_PAYMENT[error.code];
      setState({ phase: 'error', tokenId: id, message: known ?? `${error.message}.`, charged: error.unsure ? 'unknown' : 'no' });
    } finally {
      sending.current = false;
    }
  };
  const again = () => setState({ phase: 'pay' });

  const refusal = state.phase === 'refused' ? refusalWords(state.result.reason, item, facts, 'shop') : null;

  return (
    <Frame>
      <div style={{ flex: '1 1 min(100%, 340px)', aspectRatio: '1', maxWidth: 560, minWidth: 0, borderRadius: 8, background: look.bg, display: 'grid', placeItems: 'center', position: 'relative' }}>
        <span className={`ic ${look.icon}`} aria-hidden="true" style={{ width: '38%', height: '38%', color: look.fg }}></span>
        <span style={{ position: 'absolute', top: 14, left: 14, background: 'var(--kp-card)', border: '1.5px solid var(--kp-tag-edge)', borderRadius: 4, font: "700 13px/1 'Work Sans', sans-serif", padding: '6px 8px', color: 'var(--kp-tag-text)' }}>
          {item.minAge ? `Ages ${ageLabel(item.minAge)}` : 'All ages'}
        </span>
      </div>

      <div style={{ flex: '1 1 min(100%, 340px)', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 18 }}>
        <h1 style={{ margin: 0, font: '600 clamp(32px, 4vw, 44px)/1.08 Fraunces, serif', color: INK }}>{item.name}</h1>
        {item.description || item.note ? <p style={{ margin: 0, fontSize: 17, lineHeight: 1.6, color: 'var(--kp-text-2)' }}>{item.description ?? item.note}</p> : null}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <span style={{ font: '600 30px/1 Fraunces, serif' }}>
            {onEth ? usdcPrice : price} <span style={{ font: "600 14px 'Work Sans', sans-serif", color: SOFT }}>{onEth ? 'USDC' : 'CCD'}</span>
          </span>
          <span style={{ font: "700 12px/1 'Work Sans', sans-serif", letterSpacing: '.08em', textTransform: 'uppercase', border: '1px dashed var(--kp-edge)', padding: '4px 6px', borderRadius: 4, color: SOFT }}>Testnet</span>
        </div>

        <section style={{ background: 'var(--kp-card)', border: `1px solid ${LINE}`, borderRadius: 14, padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }} aria-live="polite" data-tour="pay">
          {state.phase === 'pay' || paying ? (
            <form onSubmit={pay} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <strong style={{ fontSize: 17 }}>Pay with your agent</strong>
              <p style={{ margin: 0, fontSize: 14, color: SOFT }}>Tell us which agent is buying. We’ll check its badge and its rules on Concordium before charging{onEth ? ', even though the money moves on Ethereum' : ''}.</p>
              <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <legend style={{ padding: 0, fontSize: 14, fontWeight: 600, marginBottom: 6 }}>Pay in</legend>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {[['concordium', 'CCD on Concordium'], ['ethereum', 'USDC on Ethereum']].map(([id, label]) => (
                    <label key={id} style={{ flex: '1 1 150px', minHeight: 44, display: 'flex', alignItems: 'center', gap: 8, padding: '0 12px', borderRadius: 10, border: `1.5px solid ${chain === id ? INK : 'var(--kp-edge)'}`, background: chain === id ? 'var(--kp-bg)' : 'transparent', fontSize: 14, fontWeight: 600, cursor: paying ? 'not-allowed' : 'pointer' }}>
                      <input type="radio" name="pay-chain" value={id} checked={chain === id} onChange={() => setChain(id)} disabled={paying} style={{ accentColor: INK }} />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
              <label htmlFor="agent-number" style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 14, fontWeight: 600 }}>
                Agent number
                <input
                  id="agent-number"
                  value={agentInput}
                  onChange={(e) => setAgentInput(e.target.value)}
                  inputMode="numeric"
                  autoComplete="off"
                  disabled={paying}
                  aria-invalid={!agentOk}
                  aria-describedby="agent-number-hint"
                  style={{ minHeight: 48, padding: '0 14px', borderRadius: 10, border: '1px solid var(--kp-edge)', background: 'var(--kp-field)', color: 'var(--kp-text)', font: "500 16px 'JetBrains Mono', monospace", maxWidth: 220, width: '100%', boxSizing: 'border-box' }}
                />
                <span id="agent-number-hint" style={{ fontSize: 13, fontWeight: 400, color: agentOk ? SOFT : 'var(--kp-no)' }}>
                  {agentOk ? 'The number on the agent’s badge, for example 1628.' : 'Enter the agent’s number, digits only.'}
                </span>
              </label>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button type="submit" disabled={paying || !agentOk} style={{ flex: 1, minHeight: 52, borderRadius: 999, border: 0, background: 'var(--kp-solid)', color: 'var(--kp-on-solid)', font: "600 16px 'Work Sans', sans-serif", display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 10, cursor: paying || !agentOk ? 'not-allowed' : 'pointer', opacity: paying || !agentOk ? 0.6 : 1 }}>
                  <span className="ic i-qr" aria-hidden="true"></span>
                  {paying ? 'Checking the badge…' : 'Pay with your agent'}
                </button>
              </div>
              {paying ? (
                <p role="status" style={{ margin: 0, fontSize: 13, color: SOFT }}>{onEth ? 'Checking the badge on Concordium, then taking payment on Ethereum Sepolia.' : 'Checking the badge, then taking payment.'} On the test network this takes about half a minute. Please keep this page open.</p>
              ) : (
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, color: SOFT }}>
                  <span className="ic i-shield sm" aria-hidden="true"></span>
                  Checks: badge · age band · limit · not paused
                </div>
              )}
            </form>
          ) : null}

          {state.phase === 'sold' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <Mark ok />
                <div>
                  <strong style={{ fontSize: 18 }}>Sold — thank you!</strong>
                  <div style={{ fontSize: 14, color: SOFT }}>{state.result.chain === 'ethereum' ? `Paid ${state.result.paidUsdc} USDC on ${state.result.chainName} by Agent #${tokenId}` : `Paid ${price} CCD by Agent #${tokenId}`}</div>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', gap: '6px 16px', fontSize: 14, background: 'var(--kp-bg)', padding: '12px 14px', borderRadius: 10 }}>
                <span style={{ color: SOFT }}>Item</span>
                <span style={{ textAlign: 'right' }}>{item.name}</span>
                {facts ? (
                  <>
                    <span style={{ color: SOFT }}>Verified adult</span>
                    <span style={{ textAlign: 'right' }}>{facts.verifiedAdult ? 'Yes' : 'Not recorded'}</span>
                    <span style={{ color: SOFT }}>Age band</span>
                    <span style={{ textAlign: 'right' }}>{band(facts.ageBand)} ({item.minAge ? `item ${item.minAge}+` : 'item for all ages'})</span>
                    <span style={{ color: SOFT }}>Limit</span>
                    <span style={{ textAlign: 'right' }}>{facts.maxPerPurchaseMicroCcd ? `${ccd(facts.maxPerPurchaseMicroCcd)} CCD` : 'Not set'}</span>
                  </>
                ) : null}
              </div>
              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
                <a href={state.result.explorerUrl} target="_blank" rel="noreferrer" className="kp-link" style={{ font: MONO }}>
                  payment {shortHash(state.result.transaction)} ↗
                </a>
                {state.result.chain === 'ethereum' && state.result.auditUrl ? (
                  <a href={state.result.auditUrl} target="_blank" rel="noreferrer" className="kp-link" style={{ font: MONO }}>
                    Concordium record {shortHash(state.result.auditTransaction)} ↗
                  </a>
                ) : null}
                <Link href="/store" className="kp-link">Back to the shop</Link>
              </div>
            </div>
          ) : null}

          {state.phase === 'refused' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <Mark />
                <div>
                  <strong style={{ fontSize: 18 }}>We can’t sell this to this agent</strong>
                  <div style={{ fontSize: 14, color: SOFT }}>Reason: {refusal.short}</div>
                </div>
              </div>
              <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5 }}>
                {refusal.text} Nothing was charged{state.result.auditTransaction ? ', and the agent’s parent or guardian can see this.' : '.'}
              </p>
              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
                <Link href="/store" style={pillButton}>Choose something else</Link>
                <button type="button" onClick={again} style={{ ...pillButton, border: 0, padding: '0 6px', textDecoration: 'underline' }}>Use a different agent</button>
                {state.result.auditTransaction ? (
                  <a href={state.result.auditUrl} target="_blank" rel="noreferrer" className="kp-link" style={{ font: MONO }}>
                    record {shortHash(state.result.auditTransaction)} ↗
                  </a>
                ) : (
                  <span style={{ fontSize: 13, color: SOFT }}>No on-chain record was written for this refusal.</span>
                )}
              </div>
            </div>
          ) : null}

          {state.phase === 'error' ? (
            <div role="alert" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <span style={{ width: 44, height: 44, borderRadius: '50%', background: 'var(--kp-warn-bg)', color: 'var(--kp-warn)', display: 'grid', placeItems: 'center', flex: 'none' }}>
                  <span className="ic i-alert lg" aria-hidden="true"></span>
                </span>
                <strong style={{ fontSize: 18 }}>{state.charged === 'no' ? 'We couldn’t start this purchase' : 'Something went wrong on our side'}</strong>
              </div>
              <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5 }}>
                {state.charged === 'no'
                  ? `${state.message} Nothing was charged.`
                  : `${state.message} We couldn’t confirm the sale. Before trying again, check the agent’s activity to see whether a payment went out.`}
              </p>
              <div>
                <button type="button" onClick={again} style={pillButton}>Try again</button>
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </Frame>
  );
}
