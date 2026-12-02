'use client';
// "My jar": the child's own history, newest first and grouped by day, in kind and simple words.
// Earned, added by a grown-up, spent, saved to a goal, and the times a shop said no (with why).
import Link from 'next/link';
import { Banner, ExplorerLink } from '@/components/Bits';
import { ChildShell, kidHref } from '@/components/ChildShell';
import { byDay, kidEvent, sumOf, timeOf, useExtras } from '@/components/kid/words';
import { ccd, useApi } from '@/lib/live';

function Tile({ label, value, tone, unit = true }) {
  return (
    <div className="card col" style={{ gap: 4, padding: 16, borderWidth: 2 }}>
      <span className="t-label" style={{ fontSize: 13 }}>{label}</span>
      <span className={`amt ${tone ?? ''}`} style={{ fontSize: 24, fontFamily: 'var(--font-display)' }}>
        {value}
        {unit ? <span className="cur">CCD</span> : null}
      </span>
    </div>
  );
}

export default function ChildActivity({ tokenId = '1628' }) {
  const agentApi = useApi(`/agents/${tokenId}`);
  const { names } = useExtras(tokenId);
  const agent = agentApi.data;
  const events = agent?.events ?? [];
  const days = byDay(events);
  const noes = events.filter((event) => event.type === 'refused').length;
  const aside =
    agent ? (
      <span className="amt" style={{ fontSize: 18 }} aria-label={`In my jar: ${ccd(agent.balanceMicroCcd)} CCD`}>{ccd(agent.balanceMicroCcd)}<span className="cur">CCD</span></span>
    ) : null;

  return (
    <ChildShell current="activity" agent={tokenId} title="My jar story" avatar={agent?.profile?.avatar} aside={aside}>
      {agentApi.error && !agent ? (
        <Banner kind="neg">
          <strong>{agentApi.error.status === 404 ? 'I can’t find your jar.' : 'I can’t see your jar right now.'}</strong>{' '}
          {agentApi.error.status === 404 ? 'Please ask your grown-up for help.' : (
            <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 8 }} onClick={agentApi.reload}>Try again</button>
          )}
        </Banner>
      ) : null}

      {agentApi.loading && !agent ? (
        <div className="col" role="status" aria-label="Getting your jar story">
          {[0, 1, 2].map((n) => <div key={n} className="sk" style={{ height: 72, borderRadius: 'var(--r-lg)' }} aria-hidden="true"></div>)}
        </div>
      ) : null}

      {agent?.timelineUnavailable ? (
        <Banner kind="warn"><strong>I can’t read your jar story right now.</strong> Your money is safe. Try again in a little while.</Banner>
      ) : null}

      {agent && events.length ? (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(132px, 1fr))', gap: 12 }}>
            <Tile label="Earned" value={`+${ccd(sumOf(events, 'earn'))}`} tone="pos" />
            <Tile label="Added by my grown-up" value={`+${ccd(sumOf(events, 'allowance'))}`} tone="pos" />
            <Tile label="Saved for goals" value={ccd(sumOf(events, 'goal'))} />
            <Tile label="Spent" value={ccd(sumOf(events, 'buy'))} />
            <Tile label="Shop said no" value={noes === 1 ? '1 time' : `${noes} times`} unit={false} />
          </div>
          <p className="t-sm t-3" style={{ margin: 0 }}>All amounts are in CCD.</p>

          {days.map((day) => (
            <section key={day.key} className="col" style={{ gap: 10 }}>
              <h2 className="t-h4" style={{ fontSize: 20 }}>{day.label}</h2>
              <div className="card" style={{ padding: '4px 18px', borderWidth: 2 }}>
                {day.events.map((event, index) => {
                  const row = kidEvent(event, names);
                  return (
                    <div key={event.transaction} className="row" style={{ gap: 14, padding: '14px 0', alignItems: 'flex-start', borderTop: index ? '1px solid var(--border)' : 0 }}>
                      <span className={`tl-ico ${row.ico}`} style={{ flex: 'none', ...(row.ico === 'no' ? { background: 'var(--warn-soft)', color: 'var(--warn)' } : null) }}>
                        <span className={`ic ${row.icon}`} aria-hidden="true"></span>
                      </span>
                      <div className="grow col" style={{ gap: 2 }}>
                        <strong style={{ fontSize: 17, overflowWrap: 'anywhere' }}>{row.title}</strong>
                        {row.detail ? <span className="t-2" style={{ fontSize: 15 }}>{row.detail}</span> : null}
                        <span className="row wrap t-sm t-3" style={{ gap: '2px 12px' }}>
                          {timeOf(event.time)}
                          {event.explorerUrl ? <ExplorerLink href={event.explorerUrl}>See the record</ExplorerLink> : null}
                        </span>
                      </div>
                      {row.amount ? <span className={`amt ${row.tone}`} style={{ fontSize: 17, flex: 'none' }}>{row.amount}<span className="cur">CCD</span></span> : null}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </>
      ) : null}

      {agent && !events.length && !agent.timelineUnavailable ? (
        <div className="card col" style={{ gap: 12, alignItems: 'flex-start', borderWidth: 2 }}>
          <h2 className="t-h4" style={{ fontSize: 20 }}>Nothing here yet</h2>
          <p className="t-2">Finish a lesson to earn your first money. It will show up here.</p>
          <Link className="btn btn-primary" href={kidHref('/kid/lesson', tokenId)}>Start a lesson</Link>
        </div>
      ) : null}
    </ChildShell>
  );
}
