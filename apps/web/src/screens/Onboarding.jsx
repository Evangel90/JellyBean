'use client';
// The 18+ proof: what it is, how it will work, and where it stands in this build.
// The wallet step is not connected yet, so this page explains and reports; it never claims a proof exists.
import Link from 'next/link';
import { BeanFace } from '@/components/BeanFace';
import { Banner, ExplorerLink } from '@/components/Bits';
import { ParentShell } from '@/components/ParentShell';
import { shortHash, useApi } from '@/lib/live';

const STEPS = [
  ['Connect your Concordium wallet', 'The wallet already holds an identity that an identity provider checked when you created it.'],
  ['We ask your wallet one question', '“Is the owner of this account over 18?” Nothing else is requested.'],
  ['You approve in your wallet', 'The wallet makes a zero-knowledge proof from your identity. It answers yes or no and reveals nothing more.'],
  ['The answer is written to each agent’s record', 'It is stored on chain in the Concordium Agent Registry, next to the age band and the spending limit.'],
  ['Shops read it before they sell', 'A shop that needs a verified adult refuses any agent without the proof and says why.'],
];

export default function Onboarding() {
  const { data, error, loading } = useApi('/family');
  const agents = data?.agents ?? [];

  return (
    <ParentShell current="family" title="Prove 18+" back="/parent" crumbs={[{ label: 'Family', href: '/parent' }, { label: 'Prove you are over 18' }]}>
      <div className="col" style={{ gap: 8, maxWidth: 720 }}>
        <h1 className="t-h2">Prove you’re over 18, without sharing your birthdate</h1>
        <p className="t-2">
          Every agent needs a verified adult behind it. Your Concordium wallet can prove that you are over 18 without
          telling us, or any shop, when you were born.
        </p>
      </div>

      <Banner kind="warn" icon="i-alert">
        <strong>Not connected in this build.</strong> The wallet step that makes the proof is not wired up yet, so you cannot
        complete it here and no adult proof is recorded for your agents. Until it is, a shop that requires a verified adult
        will refuse them with the reason “no verified adult”.
      </Banner>

      <div className="split">
        <section className="card col" style={{ gap: 20 }}>
          <h2 className="t-h4">How the proof will work</h2>
          <ol className="steps">
            {STEPS.map(([title, body], i) => (
              <li key={title}>
                <span className="dot" aria-hidden="true">{i + 1}</span>
                <div>
                  <div className="t">{title}</div>
                  <div className="s" style={{ fontSize: 'var(--fs-sm)' }}>{body}</div>
                </div>
              </li>
            ))}
          </ol>
          <div className="g2">
            <div className="well col" style={{ gap: 6 }}>
              <span className="row" style={{ gap: 8 }}><span className="ic i-check" aria-hidden="true" style={{ color: 'var(--pos)' }}></span><strong className="t-sm">Shared</strong></span>
              <span className="t-sm t-2">One fact: you are over 18.</span>
            </div>
            <div className="well col" style={{ gap: 6 }}>
              <span className="row" style={{ gap: 8 }}><span className="ic i-x" aria-hidden="true" style={{ color: 'var(--text-3)' }}></span><strong className="t-sm">Not shared</strong></span>
              <span className="t-sm t-2">Your birthdate, name, ID number and country.</span>
            </div>
          </div>
        </section>

        <aside className="col aside-grid" style={{ gap: 20 }}>
          <section className="card col" style={{ gap: 14 }} aria-live="polite">
            <h2 className="t-label">Where your agents stand</h2>
            {loading && !data ? <span className="t-sm t-2" role="status">Reading the agent records…</span> : null}
            {error && !data ? <span className="t-sm t-2" role="alert">The agent records could not be read: {error.message}.</span> : null}
            {data && !agents.length ? <span className="t-sm t-2">You have no agents yet.</span> : null}
            {agents.map((agent) => (
              <div key={agent.tokenId} className="row" style={{ gap: 12 }}>
                <BeanFace className={`av-${agent.profile.avatar}`} />
                <div className="grow">
                  <div className="t-sm" style={{ fontWeight: 650 }}>{agent.profile.child} · {agent.profile.agent}</div>
                  <div className="t-xs t-3">Agent #{agent.tokenId}</div>
                </div>
                <span className={`pill ${agent.verifiedAdult ? 'pill-verified' : 'pill-unverified'}`}>
                  <span className={`ic ${agent.verifiedAdult ? 'i-shield' : 'i-x'}`} aria-hidden="true"></span>
                  {agent.verifiedAdult ? 'Proof recorded' : 'No proof'}
                </span>
              </div>
            ))}
            {data ? (
              <div className="row between wrap t-sm" style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                <span className="t-2">Your account</span>
                <ExplorerLink href={data.parent.url}>{shortHash(data.parent.address)}</ExplorerLink>
              </div>
            ) : null}
          </section>
          <section className="card col" style={{ gap: 10 }}>
            <h2 className="t-label">What works without it</h2>
            <p className="t-sm t-2">
              Age bands, spending limits, pausing and the on-chain record of every payment and refusal all work today.
              The demo shops do not require the adult proof, so your agents can still buy there.
            </p>
            <div className="row wrap">
              <Link className="btn btn-secondary btn-sm" href="/check">See what shops see</Link>
              <Link className="btn btn-ghost btn-sm" href="/parent">Back to family</Link>
            </div>
          </section>
        </aside>
      </div>
    </ParentShell>
  );
}
