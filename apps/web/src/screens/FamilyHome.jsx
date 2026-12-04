'use client';
// Family home for the parent: each child's agent, the family jar and recent activity, read live.
import Link from 'next/link';
import { BeanFace } from '@/components/BeanFace';
import { Amount, Banner, StatusPill, TimelineRow } from '@/components/Bits';
import { ParentShell } from '@/components/ParentShell';
import { AdultProofStrip, useAdultProof } from '@/components/proof/AdultProof';
import { startTour } from '@/components/tour/Tour';
import { useFamily } from '@/lib/familyme';
import { band, ccd, toRow, useApi } from '@/lib/live';

const WEEK = 7 * 24 * 60 * 60 * 1000;

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
}

function sum(events, type) {
  return events.filter((e) => e.type === type).reduce((total, e) => total + (BigInt(e.amountMicroCcd) < 0n ? -BigInt(e.amountMicroCcd) : BigInt(e.amountMicroCcd)), 0n);
}

function ChildCard({ agent, last }) {
  const { profile } = agent;
  return (
    <article className="card col" style={{ gap: 16 }}>
      <div className="row between wrap" style={{ gap: 10 }}>
        <div className="row" style={{ minWidth: 0 }}>
          <BeanFace className={`lg av-${profile.avatar}`} />
          <div style={{ minWidth: 0 }}>
            <h2 className="t-h4" style={{ overflowWrap: 'anywhere' }}>{profile.agent}</h2>
            <span className="t-sm t-2" style={{ display: 'block', overflowWrap: 'anywhere' }}>{profile.child}’s agent</span>
            <span className="t-xs t-3" style={{ display: 'block', whiteSpace: 'nowrap' }}>#{agent.tokenId} · ages {band(agent.ageBand)}</span>
          </div>
        </div>
        <StatusPill status={agent.status} />
      </div>
      <div className="row between" style={{ alignItems: 'flex-end' }}>
        <div className="col" style={{ gap: 2 }}><span className="t-label">Balance</span><Amount value={ccd(agent.balanceMicroCcd)} className="lg" /></div>
        <div className="col" style={{ gap: 2, alignItems: 'flex-end' }}>
          <span className="t-label">Limit</span>
          <span className="t-sm" style={{ fontWeight: 600 }}>{agent.maxPerPurchaseMicroCcd ? `${ccd(agent.maxPerPurchaseMicroCcd)} CCD / purchase` : 'Not set'}</span>
          <span className="t-xs t-3">{agent.verifiedAdult ? (agent.adultProofSimulated ? 'Adult proof simulated for testing' : 'Verified adult on record') : 'Adult proof not recorded yet'}</span>
        </div>
      </div>
      <hr className="divider" />
      <div className="row" style={{ gap: 10 }}>
        {last ? (
          <>
            <span className={`tl-ico ${last.ico}`} style={{ width: 32, height: 32, borderRadius: 10 }}><span className={`ic ${last.icon} sm`} aria-hidden="true"></span></span>
            <div className="grow">
              <div className="t-sm" style={{ fontWeight: 600 }}>{last.what}</div>
              <div className="t-xs t-3">{[last.reason.replace('— ', ''), last.meta].filter(Boolean).join(' · ')}</div>
            </div>
          </>
        ) : (
          <div className="grow t-sm t-3">No activity yet</div>
        )}
        <Link className="btn btn-ghost btn-sm" href={`/parent/agents/${agent.tokenId}`}>Open <span className="ic i-chevron sm" aria-hidden="true"></span></Link>
      </div>
    </article>
  );
}

export default function FamilyHome() {
  const { data, error, loading, reload } = useApi('/family');
  const everyAgent = data?.agents ?? [];
  // Revoked agents can never pay again, so they are kept out of the family view; their history stays in the timeline.
  const agents = everyAgent.filter((a) => a.status !== 'revoked');
  const revokedCount = everyAgent.length - agents.length;
  const goals = useApi('/goals');
  const proof = useAdultProof();
  const { family } = useFamily();
  const openGoals = (goals.data?.goals ?? []).filter((g) => g.status === 'open' || g.status === 'reached');
  const byId = Object.fromEntries(everyAgent.map((a) => [a.tokenId, a]));
  const recent = data?.recent ?? [];
  const rows = recent.map((e) => toRow(e, byId[e.tokenId]));

  const today = new Date().toDateString();
  const refusedToday = recent.filter((e) => e.type === 'refused' && new Date(e.time).toDateString() === today);
  const week = recent.filter((e) => Date.now() - new Date(e.time).getTime() < WEEK);

  const summary = loading && !data ? 'Reading your family’s agents from Concordium…'
    : !data ? 'Nothing to show yet'
    : `${agents.length} ${agents.length === 1 ? 'agent' : 'agents'} · family jar ${ccd(data.treasury.balanceMicroCcd)} CCD`;

  return (
    <ParentShell current="family" title="JellyBean" crumbs={[{ label: 'Family' }]}>
      <div className="section-head">
        <div className="col" style={{ gap: 4 }}><h1 className="t-h2">{greeting()}</h1><p className="t-2">{summary}</p></div>
        <div className="row wrap">
          {family?.demo ? <button type="button" className="btn btn-ghost" onClick={startTour}><span className="ic i-play" aria-hidden="true"></span>Take the tour</button> : null}
          <Link className="btn btn-secondary" href="/parent/treasury"><span className="ic i-plus" aria-hidden="true"></span>Fund the family jar</Link>
          <Link className="btn btn-primary" href="/parent/agents/new"><span className="ic i-plus" aria-hidden="true"></span>Add a child</Link>
        </div>
      </div>

      {error ? (
        <Banner kind="neg">
          <strong>{data ? 'This page could not be refreshed.' : 'Your family could not be loaded.'}</strong>{' '}
          {/failed to fetch|load failed|networkerror/i.test(error.message) ? 'The JellyBean server could not be reached' : `The server said: ${error.message}`}.{data ? ' You are looking at the last copy that loaded.' : ''}{' '}
          <button type="button" className="btn btn-ghost btn-sm" onClick={reload} disabled={loading}>{loading ? 'Trying…' : 'Try again'}</button>
        </Banner>
      ) : null}

      <div data-tour="proof"><AdultProofStrip proof={proof} /></div>

      {refusedToday.length ? (
        <div className="banner neg" role="status">
          <span className="ic i-alert" aria-hidden="true"></span>
          <div className="grow">
            <strong>{refusedToday.length === 1 ? 'One purchase was refused today.' : `${refusedToday.length} purchases were refused today.`}</strong> Nothing was charged.
          </div>
          <Link href="/parent/timeline?type=refused" className="t-sm" style={{ fontWeight: 650, whiteSpace: 'nowrap' }}>Review</Link>
        </div>
      ) : null}

      <div className="split">
        <div className="col" style={{ gap: 20, minWidth: 0 }}>
          <div className="g2" data-tour="children">
            {loading && !data ? (
              <>
                <div className="card sk" style={{ height: 210 }} aria-hidden="true"></div>
                <div className="card sk" style={{ height: 210 }} aria-hidden="true"></div>
              </>
            ) : null}
            {agents.map((agent) => <ChildCard key={agent.tokenId} agent={agent} last={rows.find((r) => r.k === agent.tokenId)} />)}
            {revokedCount ? (
              <p className="t-xs t-3" style={{ gridColumn: '1 / -1', margin: 0 }}>
                {revokedCount === 1 ? 'One revoked agent is hidden.' : `${revokedCount} revoked agents are hidden.`} Its history is still in the <Link href="/parent/timeline">timeline</Link>.
              </p>
            ) : null}
            {data && !agents.length ? (
              <article className="card col" style={{ gap: 10, alignItems: 'flex-start' }}>
                <h2 className="t-h4">No children yet</h2>
                <p className="t-sm t-2">Create an agent for your child and set its rules. It takes about two minutes.</p>
                <Link className="btn btn-primary btn-sm" href="/parent/agents/new">Add a child</Link>
              </article>
            ) : null}
          </div>

          <section className="card" style={{ padding: '8px 20px 4px' }}>
            <div className="section-head" style={{ padding: '12px 4px 4px' }}><h2 className="t-h4">Recent activity</h2><Link href="/parent/timeline" className="t-sm" style={{ fontWeight: 600 }}>See all</Link></div>
            {rows.length ? (
              <div className="tl">{rows.slice(0, 6).map((row) => <TimelineRow key={row.id} row={row} showWho />)}</div>
            ) : (
              <p className="t-sm t-2" style={{ padding: '16px 4px 20px' }}>{loading && !data ? 'Loading…' : !data ? 'Activity could not be loaded.' : data.timelineUnavailable ? 'The activity history could not be reached just now. Balances and rules are current; reload in a moment.' : 'Nothing yet. Payments, rewards and refusals appear here once they are on chain.'}</p>
            )}
          </section>
        </div>

        <aside className="col" style={{ gap: 20 }}>
          <section className="card col" style={{ gap: 12 }}>
            <div className="row between"><h2 className="t-label">Family jar</h2><span className="testnet">Testnet</span></div>
            <Amount value={data ? ccd(data.treasury.balanceMicroCcd) : '—'} className="xl" />
            <span className="t-sm t-2">Allowances, top-ups and lesson rewards are paid from here.</span>
            <div className="row wrap">
              <Link className="btn btn-secondary btn-sm" href="/parent/treasury">Fund</Link>
              {data ? <a className="btn btn-ghost btn-sm" href={data.treasury.url} target="_blank" rel="noreferrer">View on chain</a> : null}
            </div>
          </section>
          <section className="card col" style={{ gap: 14 }}>
            <div className="row between"><h2 className="t-label">Shared goals</h2><Link href="/parent/goals" className="t-sm" style={{ fontWeight: 600 }}>Manage</Link></div>
            {openGoals.length ? openGoals.slice(0, 3).map((goal) => {
              const percent = Math.min(100, Math.round((Number(goal.savedMicroCcd) / Math.max(1, Number(goal.targetMicroCcd))) * 100));
              return (
                <div key={goal.id} className="col" style={{ gap: 8 }}>
                  <div className="row between"><strong className="t-sm">{goal.name}</strong><span className="t-sm t-num">{ccd(goal.savedMicroCcd)} / {ccd(goal.targetMicroCcd)}</span></div>
                  <div className="progress" role="progressbar" aria-label={goal.name} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${percent}%` }}></span></div>
                  <span className="t-xs t-3">{goal.status === 'reached' ? 'Target reached. Ready to pay out.' : `${percent}% of the way there`}</span>
                </div>
              );
            }) : (
              <span className="t-sm t-2">{goals.loading ? 'Loading…' : goals.error ? 'Goals could not be loaded.' : 'No goals open right now.'}</span>
            )}
          </section>
          <section className="card col" style={{ gap: 10 }}>
            <h2 className="t-label">Last 7 days</h2>
            {data ? (
              <>
                <div className="row between t-sm"><span className="t-2">Earned from lessons</span><Amount value={`+${ccd(sum(week, 'earn'))}`} className="pos" /></div>
                <div className="row between t-sm"><span className="t-2">Spent</span><Amount value={ccd(sum(week, 'buy'))} /></div>
                <div className="row between t-sm"><span className="t-2">Saved to goals</span><Amount value={ccd(sum(week, 'goal'))} /></div>
                <div className="row between t-sm"><span className="t-2">Refused</span><span className="t-num" style={{ fontWeight: 650 }}>{week.filter((e) => e.type === 'refused').length}</span></div>
              </>
            ) : (
              <span className="t-sm t-2">{loading ? 'Loading…' : 'Not available until your family loads.'}</span>
            )}
          </section>
        </aside>
      </div>
    </ParentShell>
  );
}
