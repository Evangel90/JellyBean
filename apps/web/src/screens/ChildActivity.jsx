'use client';
// "My jar": how much the child has, then where it came from and where it went, then the story of
// each thing that happened, newest first, in kind and simple words. The balance comes first and is
// the biggest thing on the page, next to the jar itself.
import Link from 'next/link';
import { Jar } from '@/components/art/Bean';
import { Banner, ExplorerLink } from '@/components/Bits';
import { ChildShell, kidHref } from '@/components/ChildShell';
import { byDay, jarFill, kidEvent, sumOf, timeOf, useExtras } from '@/components/kid/words';
import { ccd, useApi } from '@/lib/live';

const CSS = `
.mj-hero{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:16px clamp(20px,5vw,48px);border-width:2px;border-radius:var(--r-xl);padding:clamp(20px,4vw,36px);background:linear-gradient(160deg,var(--brand-soft),var(--surface) 62%)}
.mj-hero-text{display:flex;flex-direction:column;gap:8px;min-width:0;flex:0 1 380px}
.mj-balance{font-size:clamp(48px,13vw,84px)!important;line-height:.95}
.mj-flow{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:14px}
.mj-flow .card{border-width:2px;display:flex;flex-direction:column;gap:10px;padding:18px}
.mj-flow h2{display:flex;align-items:baseline;justify-content:space-between;gap:12px;font-size:19px;margin:0}
.mj-flow dl{margin:0;display:flex;flex-direction:column;gap:6px}
.mj-flow dl div{display:flex;justify-content:space-between;gap:12px;font-size:16px}
.mj-flow dt{color:var(--text-2)}.mj-flow dd{margin:0;font-weight:650;font-variant-numeric:tabular-nums}
`;

/** One side of the jar's sums: a heading with its total, then the two things that make it up. */
function Flow({ title, total, tone, rows }) {
  return (
    <section className="card">
      <h2>
        {title}
        <span className={`amt ${tone ?? ''}`} style={{ fontSize: 24, fontFamily: 'var(--font-display)' }}>{total}<span className="cur">CCD</span></span>
      </h2>
      <dl>
        {rows.map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value} CCD</dd></div>
        ))}
      </dl>
    </section>
  );
}

export default function ChildActivity({ tokenId = '1628' }) {
  const agentApi = useApi(`/agents/${tokenId}`);
  const { names } = useExtras(tokenId);
  const agent = agentApi.data;
  const events = agent?.events ?? [];
  const days = byDay(events);
  const earned = sumOf(events, 'earn');
  const given = sumOf(events, 'allowance');
  const spent = sumOf(events, 'buy');
  const saved = sumOf(events, 'goal');
  const paused = agent && agent.status !== 'active';
  // Money that reached the jar without a note saying what it was for (for example, sent straight to
  // the jar's account). Counting it keeps the sums true: what came in is what went out plus what is left.
  const unlabelled = agent ? BigInt(agent.balanceMicroCcd) + spent + saved - earned - given : 0n;
  const other = unlabelled > 0n ? unlabelled : 0n;

  return (
    <ChildShell current="activity" agent={tokenId} title="My jar" avatar={agent?.profile?.avatar}>
      <style>{CSS}</style>
      {agentApi.error && !agent ? (
        <Banner kind="neg">
          <strong>{agentApi.error.status === 404 ? 'I can’t find your jar.' : 'I can’t see your jar right now.'}</strong>{' '}
          {agentApi.error.status === 404 ? 'Please ask your parent or guardian for help.' : (
            <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 8 }} onClick={agentApi.reload}>Try again</button>
          )}
        </Banner>
      ) : null}

      {agentApi.loading && !agent ? (
        <div className="col" role="status" aria-label="Getting your jar">
          <div className="sk" style={{ height: 260, borderRadius: 'var(--r-xl)' }} aria-hidden="true"></div>
          {[0, 1].map((n) => <div key={n} className="sk" style={{ height: 72, borderRadius: 'var(--r-lg)' }} aria-hidden="true"></div>)}
        </div>
      ) : null}

      {agent ? (
        <section className="card mj-hero" aria-label="How much is in my jar">
          <Jar fill={jarFill(agent.balanceMicroCcd)} size={150} />
          <div className="mj-hero-text">
            <span className="t-label" style={{ fontSize: 15 }}>In my jar right now</span>
            <span className="amt xl mj-balance">{ccd(agent.balanceMicroCcd)}<span className="cur">CCD</span></span>
            <p className="t-2" style={{ fontSize: 16, margin: 0 }}>
              {paused
                ? 'Buying is paused for now. Your money is safe in your jar.'
                : agent.maxPerPurchaseMicroCcd
                  ? `This is yours to spend or save. The most you can spend in one go is ${ccd(agent.maxPerPurchaseMicroCcd)} CCD.`
                  : 'This is yours to spend or save.'}
            </p>
            <div className="row wrap" style={{ gap: 10, marginTop: 4 }}>
              <Link className="btn btn-primary" href={kidHref('/kid/lesson', tokenId)}>Earn more</Link>
              <Link className="btn btn-secondary" href={kidHref('/kid/goals', tokenId)}>Save for a goal</Link>
            </div>
          </div>
        </section>
      ) : null}

      {agent?.timelineUnavailable ? (
        <Banner kind="warn"><strong>I can’t read your jar story right now.</strong> Your money is safe. Try again in a little while.</Banner>
      ) : null}

      {agent && events.length ? (
        <>
          <div className="mj-flow">
            <Flow title="Came in" total={`+${ccd(earned + given + other)}`} tone="pos" rows={[['I earned', ccd(earned)], ['From my parent or guardian', ccd(given)], ...(other ? [['Other money added', ccd(other)]] : [])]} />
            <Flow title="Went out" total={ccd(spent + saved)} rows={[['I spent', ccd(spent)], ['I saved for goals', ccd(saved)]]} />
          </div>

          <h2 className="t-h3" style={{ fontSize: 24, margin: '8px 0 -6px' }}>My jar story</h2>
          {days.map((day) => (
            <section key={day.key} className="col" style={{ gap: 10 }}>
              <h3 className="t-label" style={{ fontSize: 15, margin: 0 }}>{day.label}</h3>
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
