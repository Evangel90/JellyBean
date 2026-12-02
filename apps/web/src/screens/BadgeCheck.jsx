'use client';
// Public badge check. Shows only what the chain says about an agent: status, verified adult,
// age band and limit. Never a name, an owner or a balance.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { BadgeQr } from '@/components/BadgeQr';
import { BeanFace } from '@/components/BeanFace';
import { CopyButton, ExplorerLink, StatusPill } from '@/components/Bits';
import { band, ccd, shortBadge } from '@/lib/live';
import { useTheme } from '@/lib/theme';
import { Logo } from '@/components/Logo';
import { ThemeToggle } from '@/components/ThemeToggle';

const VERDICT = {
  active: { banner: 'pos', icon: 'i-check', head: 'Can pay within its rules.' },
  paused: { banner: 'warn', icon: 'i-pause', head: 'Paused by its guardian.', sub: 'Refuse payment for now. Nothing is wrong with the badge.' },
  revoked: { banner: 'neg', icon: 'i-x', head: 'Revoked for good.', sub: 'This agent can never pay again. Refuse payment.' },
};

/** The words for the "Verified adult" fact, from the API's check of the on-chain record. */
function adultLine(agent) {
  // An API from before the on-chain check only said whether a value was written. That is not a check,
  // so it is never shown as a yes.
  if (agent.adultProofProblem === undefined) {
    return {
      icon: 'i-alert',
      color: 'var(--warn)',
      label: 'Not checked',
      note: 'This server has not checked the record on chain.',
      sentence: 'Whether a verified adult stands behind it has not been checked, so treat it as not verified.',
    };
  }
  if (agent.verifiedAdult && agent.adultProofSimulated) {
    return {
      icon: 'i-alert',
      color: 'var(--warn)',
      label: 'Simulated for testing',
      note: 'No 18+ proof was made. The record is marked “dev-simulated” on chain.',
      sentence: 'The adult proof behind it is simulated for testing on testnet: no 18+ proof was made. A shop that does not accept simulated proofs will refuse.',
    };
  }
  if (agent.verifiedAdult) {
    return { icon: 'i-shield', color: 'var(--pos)', label: 'Yes · proof on chain', note: null, sentence: 'A verified adult is accountable for this agent.' };
  }
  if (agent.adultProofProblem === 'chain_unreachable') {
    return {
      icon: 'i-alert',
      color: 'var(--warn)',
      label: 'Could not check',
      note: 'The chain could not be read just now.',
      sentence: 'The adult proof could not be checked just now, so treat it as not verified.',
    };
  }
  if (agent.adultProof) {
    return {
      icon: 'i-alert',
      color: 'var(--neg)',
      label: 'No · record not valid',
      note: agent.adultProofProblem === 'simulated' ? 'It points to a simulated record, which is not accepted here.' : 'A value is written on the agent, but it is not a trusted verifier’s record for its owner.',
      sentence: 'A proof is written on it, but it does not check out, so a shop that requires a verified adult will refuse.',
    };
  }
  return { icon: 'i-alert', color: 'var(--warn)', label: 'Not recorded', note: null, sentence: 'No verified adult is recorded behind it yet, so a shop that requires one will refuse.' };
}

export default function BadgeCheck({ initial = '' }) {
  const theme = useTheme();
  const [input, setInput] = useState(initial);
  const [query, setQuery] = useState(initial.trim());
  const [state, setState] = useState({ phase: initial.trim() ? 'loading' : 'idle' });

  useEffect(() => {
    if (!query) return undefined;
    let live = true;
    setState({ phase: 'loading' });
    fetch(`/api/badge/${encodeURIComponent(query)}`)
      .then(async (res) => {
        if (res.status === 404) return live && setState({ phase: 'missing' });
        const body = await res.json();
        if (!res.ok) throw new Error(body?.error ?? `HTTP ${res.status}`);
        return live && setState({ phase: 'found', agent: body, at: new Date() });
      })
      .catch((error) => live && setState({ phase: 'error', message: error.message }));
    return () => {
      live = false;
    };
  }, [query]);

  const submit = (e) => {
    e.preventDefault();
    const next = input.trim();
    if (!next) return;
    window.history.replaceState(null, '', `/check?badge=${encodeURIComponent(next)}`);
    // Checking the same badge again should re-read the chain.
    if (next === query) setQuery('');
    setTimeout(() => setQuery(next), 0);
  };

  const agent = state.agent;
  const verdict = agent ? VERDICT[agent.status] : null;
  // "Verified adult" is yes only when the API's check passed: a trusted verifier's record on chain that
  // names this agent's owner. A value merely written on the agent does not count.
  const adult = agent ? adultLine(agent) : null;

  return (
    <div className="jb" data-theme={theme} style={{ width: '100%', display: 'flex', flexDirection: 'column' }}>
      <nav style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '18px clamp(16px, 4vw, 56px)', borderBottom: '1px solid var(--border)' }}>
        <Logo href="/" />
        <span className="t-sm t-3 hide-phone">Badge check</span>
        <span className="testnet" style={{ marginLeft: 'auto' }}>Testnet</span>
        <ThemeToggle />
      </nav>

      <main style={{ maxWidth: 1080, width: '100%', margin: '0 auto', padding: 'clamp(28px, 6vw, 72px) clamp(16px, 4vw, 40px)', display: 'flex', flexDirection: 'column', gap: 32, boxSizing: 'border-box' }}>
        <div className="col" style={{ gap: 12, maxWidth: 680 }}>
          <h1 className="t-h1">Check an agent badge</h1>
          <p className="t-lead">See whether an agent is allowed to pay, and whether a verified adult stands behind it. This page never shows who the child or parent is.</p>
        </div>

        <form className="card row wrap stack-phone" style={{ gap: 12, padding: 16 }} onSubmit={submit}>
          <label htmlFor="badge-id" className="t-sm" style={{ fontWeight: 600, width: '100%' }}>Badge ID or agent number</label>
          <div className="input-group grow" style={{ minWidth: 'min(100%, 240px)' }}>
            <span className="ic i-search" aria-hidden="true" style={{ color: 'var(--text-3)' }}></span>
            <input id="badge-id" value={input} onChange={(e) => setInput(e.target.value)} placeholder="JyP9Vd7z2nNJMgAatVwM3 or 1628" autoComplete="off" spellCheck={false} style={{ fontFamily: 'var(--font-mono)', fontSize: 14 }} />
          </div>
          <button type="submit" className="btn btn-primary" disabled={state.phase === 'loading'}>{state.phase === 'loading' ? 'Checking…' : 'Check'}</button>
        </form>

        <div aria-live="polite">
          {state.phase === 'loading' ? <div className="card sk" style={{ height: 280 }} role="status" aria-label="Reading the agent registry"></div> : null}

          {state.phase === 'found' ? (
            <section className="card pad-lg" style={{ display: 'flex', flexWrap: 'wrap', gap: 32 }}>
              <div className="col" style={{ flex: '1 1 min(100%, 380px)', gap: 22, minWidth: 0 }}>
                <div className="row wrap between">
                  <div className="row" style={{ gap: 12 }}>
                    <span className="avatar lg" style={{ '--av-bg': 'var(--surface-2)', color: 'var(--text-2)' }}><span className="ic i-shield xl" aria-hidden="true"></span></span>
                    <div>
                      <h2 className="t-h3">Agent #{agent.tokenId}</h2>
                      <span className="hash">{shortBadge(agent.badge)} <CopyButton value={agent.badge} label="Copy badge id" /></span>
                    </div>
                  </div>
                  <StatusPill status={agent.status} style={{ height: 32, fontSize: 13 }} />
                </div>
                <div className={`banner ${verdict.banner}`}>
                  <span className={`ic ${verdict.icon}`} aria-hidden="true"></span>
                  <div>
                    <strong>{verdict.head}</strong>{' '}
                    {verdict.sub ?? adult.sentence}
                  </div>
                </div>
                <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))', gap: 'clamp(10px, 2cqi, 16px)' }}>
                  <div className="well col" style={{ gap: 4 }}>
                    <dt className="t-label">Verified adult</dt>
                    <dd style={{ margin: 0, fontWeight: 650 }} className="row">
                      <span className={`ic ${adult.icon}`} aria-hidden="true" style={{ color: adult.color }}></span>
                      {adult.label}
                    </dd>
                    {adult.note ? <dd className="t-xs t-3" style={{ margin: 0 }}>{adult.note}</dd> : null}
                    {agent.verifiedAdult && agent.adultProofUrl ? (
                      <dd className="t-xs" style={{ margin: 0 }}><ExplorerLink href={agent.adultProofUrl}>{agent.adultProofSimulated ? 'Simulated record' : 'Verifier’s record'}</ExplorerLink></dd>
                    ) : null}
                  </div>
                  <div className="well col" style={{ gap: 4 }}><dt className="t-label">Age band</dt><dd style={{ margin: 0, fontWeight: 650 }}>{band(agent.ageBand)}</dd></div>
                  <div className="well col" style={{ gap: 4 }}><dt className="t-label">Limit per purchase</dt><dd style={{ margin: 0, fontWeight: 650 }}>{agent.maxPerPurchaseMicroCcd ? `${ccd(agent.maxPerPurchaseMicroCcd)} CCD` : 'Not set'}</dd></div>
                  <div className="well col" style={{ gap: 4 }}>
                    <dt className="t-label">Chains</dt>
                    <dd style={{ margin: 0 }} className="row wrap"><span className="chain chain-ccd"><span className="glyph" aria-hidden="true"></span>Concordium</span>{agent.chains?.includes('ethereum') ? <span className="chain chain-eth"><span className="glyph" aria-hidden="true"></span>Ethereum</span> : null}</dd>
                  </div>
                </dl>
                <p className="t-xs t-3" style={{ margin: 0 }}>Read from the Concordium Agent Registry on testnet.</p>
              </div>
              <div className="col" style={{ flex: '0 1 220px', alignItems: 'center', gap: 10 }}>
                <BadgeQr badge={agent.badge} size={180} />
                <span className="t-xs t-3">Checked {state.at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
              </div>
            </section>
          ) : null}

          {state.phase === 'missing' ? (
            <section className="card pad-lg col" style={{ gap: 12, alignItems: 'flex-start' }}>
              <span className="pill pill-unverified"><span className="ic i-alert" aria-hidden="true"></span>Not found</span>
              <h2 className="t-h3">No agent with that badge</h2>
              <p className="t-2">Check the characters and try again. If you’re a shop: treat this as “no verified adult” and don’t take payment.</p>
            </section>
          ) : null}

          {state.phase === 'error' ? (
            <div className="banner neg" role="alert">
              <span className="ic i-alert" aria-hidden="true"></span>
              <div><strong>The registry could not be reached.</strong> {state.message}. If you’re a shop, don’t take payment until the check works.</div>
            </div>
          ) : null}
        </div>

        <section className="g3">
          <div className="col" style={{ gap: 6 }}><span className="ic i-lock" aria-hidden="true" style={{ color: 'var(--text-3)' }}></span><strong>What you can’t see</strong><p className="t-sm t-2">Names, faces, birthdates, places, balances, purchases. None of it is on this page or in the badge.</p></div>
          <div className="col" style={{ gap: 6 }}><span className="ic i-shield" aria-hidden="true" style={{ color: 'var(--text-3)' }}></span><strong>How “verified adult” works</strong><p className="t-sm t-2">The parent proves they’re over 18 with a zero-knowledge proof. A verifier records the yes on chain against the parent’s account, and this page checks that record. Writing “verified” on an agent by hand does not pass.</p></div>
          <div className="col" style={{ gap: 6 }}><span className="ic i-store" aria-hidden="true" style={{ color: 'var(--text-3)' }}></span><strong>Running a shop?</strong><p className="t-sm t-2"><Link href="/merchants">Add this check to your checkout</Link> in a few lines.</p></div>
        </section>
      </main>
    </div>
  );
}
