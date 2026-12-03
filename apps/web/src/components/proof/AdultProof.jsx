'use client';
// Where the parent's 18+ proof stands, said the same way on every screen. The proof is what makes
// a shop trust an agent, so it is shown at the top of the family home and inside agent creation.
import Link from 'next/link';
import { ExplorerLink } from '@/components/Bits';
import { useApi } from '@/lib/live';

/** One reading of /proof/status, reduced to what the screens need. */
export function useAdultProof() {
  const api = useApi('/proof/status');
  const d = api.data;
  const state = !d ? (api.error ? 'unknown' : 'loading') : d.attested ? (d.simulated ? 'simulated' : 'verified') : d.unreadable ? 'unknown' : 'missing';
  const agents = (d?.agents ?? []).filter((a) => !a.revoked);
  return {
    state, // 'loading' | 'verified' | 'simulated' | 'missing' | 'unknown'
    ok: state === 'verified' || state === 'simulated',
    attestation: d?.attestation ?? null,
    uncovered: d?.needsApply ?? [],
    agentCount: agents.length,
    reload: api.reload,
  };
}

const short = (hash) => (hash ? `${hash.slice(0, 8)}…${hash.slice(-6)}` : '');

/**
 * The proof as a strip. Quiet when everything is in order, loud when something is needed.
 * `context="create"` words it for the agent wizard.
 */
export function AdultProofStrip({ proof, context = 'home' }) {
  const { state, attestation, uncovered, agentCount } = proof;
  if (state === 'loading') return <div className="card sk" style={{ height: 64 }} aria-hidden="true"></div>;

  if (state === 'missing') {
    return (
      <div className="banner warn" role="status">
        <span className="ic i-shield" aria-hidden="true"></span>
        <div className="grow">
          <strong>Prove you are over 18 first.</strong>{' '}
          {context === 'create'
            ? 'Every agent is registered with its adult’s 18+ proof, so an agent cannot be created without it.'
            : 'Shops only sell to an agent with a verified adult behind it. It takes one step and nothing about you goes on chain.'}
        </div>
        <Link className="btn btn-primary btn-sm" href="/parent/onboarding" style={{ whiteSpace: 'nowrap' }}>Prove 18+</Link>
      </div>
    );
  }

  if (state === 'unknown') {
    return (
      <div className="banner warn" role="status">
        <span className="ic i-shield" aria-hidden="true"></span>
        <div className="grow"><strong>Your 18+ proof could not be read just now.</strong> The chain did not answer. Nothing has changed; try again in a moment.</div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={proof.reload}>Try again</button>
      </div>
    );
  }

  const simulated = state === 'simulated';
  return (
    <div className="card row wrap" role="status" style={{ gap: 12, padding: '12px 18px', alignItems: 'center' }}>
      <span className={`pill ${simulated ? 'pill-paused' : 'pill-active'}`}>
        <span className="ic i-shield" aria-hidden="true"></span>{simulated ? 'Adult proof simulated' : 'Verified adult'}
      </span>
      <span className="t-sm grow" style={{ minWidth: 200 }}>
        {simulated
          ? 'A test record stands in for your 18+ proof. Shops that require a real proof refuse it.'
          : context === 'create'
            ? 'Your 18+ proof is on record. It is written into this agent’s registration, so shops trust it from its first purchase.'
            : uncovered.length
              ? `Your 18+ proof is on record, but ${uncovered.length === 1 ? 'one agent does' : `${uncovered.length} agents do`} not carry it yet.`
              : `Your 18+ proof is on record and stands behind ${agentCount === 1 ? 'your agent' : `all ${agentCount} agents`}.`}
      </span>
      {attestation?.explorerUrl ? <ExplorerLink href={attestation.explorerUrl}>{short(attestation.transaction)}</ExplorerLink> : null}
      {context === 'home' ? (
        <Link className={`btn btn-sm ${uncovered.length ? 'btn-primary' : 'btn-ghost'}`} href="/parent/onboarding">{uncovered.length ? 'Attach it' : 'Details'}</Link>
      ) : null}
    </div>
  );
}
