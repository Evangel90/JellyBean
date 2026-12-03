'use client';
// The child's home: their agent says hello, the jar shows what they have, and the next things to do
// (lessons, goals, a talk, the shop) are one tap away. Everything shown is read live.
import Link from 'next/link';
import { Bean, Jar } from '@/components/art/Bean';
import { Banner } from '@/components/Bits';
import { ChildShell, kidHref } from '@/components/ChildShell';
import { goalPercent, jarFill, kidEvent, timeOf, useExtras } from '@/components/kid/words';
import { ccd, useApi } from '@/lib/live';

const TONES = { brand: ['var(--brand-soft)', 'var(--brand-ink)'], pos: ['var(--pos-soft)', 'var(--pos)'], accent: ['var(--accent-soft)', 'var(--accent-ink)'] };

/** What the agent says first. It talks about the newest good news, and never cheers for spending. */
function hello(child, bean, newest, names) {
  const hi = child ? `Hi ${child}!` : 'Hi!';
  if (newest?.type === 'earn') return `${hi} You earned ${ccd(newest.amountMicroCcd)} CCD${names[newest.itemId] ? ` for “${names[newest.itemId]}”` : ' for a lesson'}. Well done!`;
  if (newest?.type === 'goal') return `${hi} You saved for ${names[newest.itemId] ? `“${names[newest.itemId]}”` : 'a goal'}. That is great saving!`;
  if (newest?.type === 'allowance') return `${hi} Your parent or guardian added ${ccd(newest.amountMicroCcd)} CCD to your jar.`;
  return `${hi} I’m ${bean}. What shall we do today?`;
}

export default function ChildHome({ tokenId = '1628' }) {
  const agentApi = useApi(`/agents/${tokenId}`);
  const { lessons, goals, names, reload: reloadExtras } = useExtras(tokenId);
  const agent = agentApi.data;
  const child = agent?.profile?.child;
  const bean = agent?.profile?.agent ?? 'your helper';
  const events = agent?.events ?? [];
  const todo = (lessons ?? []).filter((lesson) => lesson.status !== 'done');
  // Only goals still being saved for, or just reached. Paid-out and stopped goals live on the goals screen.
  const open = (goals ?? []).filter((goal) => goal.status === 'open' || goal.status === 'reached');
  const failed = Boolean(agentApi.error && !agent);
  const retry = () => {
    agentApi.reload();
    reloadExtras();
  };
  const link = (path) => kidHref(path, tokenId);

  return (
    <ChildShell current="home" agent={tokenId} title={child ? `Hi, ${child}!` : 'Hi!'} avatar={agent?.profile?.avatar}>
      {agentApi.error && !agent ? (
        <Banner kind="neg">
          <strong>{agentApi.error.status === 404 ? 'I can’t find your jar.' : 'I can’t see your jar right now.'}</strong>{' '}
          {agentApi.error.status === 404 ? 'Please ask your parent or guardian for help.' : 'It’s not your fault.'}{' '}
          {agentApi.error.status === 404 ? null : (
            <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 8 }} onClick={retry}>Try again</button>
          )}
        </Banner>
      ) : null}
      {agent && agent.status !== 'active' ? (
        <Banner kind="warn" icon="i-pause">
          <strong>Buying is paused.</strong> {agent.status === 'paused' ? 'Your parent or guardian paused it for now.' : 'Please talk to your parent or guardian.'} You can still learn and look around.
        </Banner>
      ) : null}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
        <section className="card col" style={{ flex: '1 1 340px', minWidth: 0, gap: 20, borderWidth: 2, borderRadius: 'var(--r-xl)' }} aria-label="My jar">
          <div className="row" style={{ gap: 12, alignItems: 'flex-end' }}>
            <Bean color={agent?.profile?.avatar ?? "grape"} face size={84} title={agent ? bean : undefined} />
            {agent ? (
              <div className="bubble agent" style={{ maxWidth: 'none', background: 'var(--surface-2)', boxShadow: 'none' }}>{hello(child, bean, events[0], names)}</div>
            ) : failed ? (
              <div className="bubble agent" style={{ maxWidth: 'none', background: 'var(--surface-2)', boxShadow: 'none' }}>I can’t look in your jar right now. Your money is safe.</div>
            ) : (
              <div className="sk grow" style={{ height: 64, borderRadius: 24 }} aria-hidden="true"></div>
            )}
          </div>
          <div className="row wrap" style={{ gap: '12px 28px', justifyContent: 'center' }}>
            <Jar fill={agent ? jarFill(agent.balanceMicroCcd) : 0} size={170} />
            <div className="col" style={{ gap: 6, minWidth: 0 }}>
              <span className="t-label" style={{ fontSize: 13 }}>In my jar</span>
              {agent ? (
                <span className="amt xl" style={{ fontSize: 'clamp(40px, 9vw, 56px)' }}>{ccd(agent.balanceMicroCcd)}<span className="cur">CCD</span></span>
              ) : failed ? (
                <span className="t-2" style={{ fontSize: 18, fontWeight: 600 }}>Not showing right now</span>
              ) : (
                <span className="sk" style={{ width: 150, height: 52 }} role="status" aria-label="Getting your jar"></span>
              )}
              <Link href={link('/kid/activity')} className="t-sm kid-more">See my jar story</Link>
            </div>
          </div>
          <div className="row wrap" style={{ gap: 12 }}>
            <Link className="btn btn-primary" href={link('/kid/chat')} style={{ flex: '1 1 150px', minHeight: 60, fontSize: 18 }}>
              <span className="ic i-chat" aria-hidden="true"></span>
              Talk to {agent ? bean : 'my helper'}
            </Link>
            <Link className="btn btn-secondary" href={link('/kid/shop')} style={{ flex: '1 1 150px', minHeight: 60, fontSize: 18 }}>
              <span className="ic i-store" aria-hidden="true"></span>
              Shop
            </Link>
          </div>
        </section>

        <div className="col" style={{ flex: '1 1 340px', minWidth: 0, gap: 24 }}>
          {todo.length ? (
            <section className="col" style={{ gap: 12 }}>
              <div className="row between">
                <h2 className="t-h4" style={{ fontSize: 20 }}>Lessons to do</h2>
                <Link href={link('/kid/lesson')} className="t-sm kid-more">All lessons</Link>
              </div>
              {todo.slice(0, 3).map((lesson) => {
                const [bg, fg] = TONES[lesson.tone] ?? TONES.brand;
                const reward = /^\d+$/.test(String(lesson.rewardMicroCcd)) ? `earn ${ccd(lesson.rewardMicroCcd)} CCD` : null;
                const steps = typeof lesson.steps === 'number' ? `${lesson.steps} steps` : null;
                return (
                  <Link key={lesson.id} className="lesson" href={link(`/kid/lesson?lesson=${encodeURIComponent(lesson.id)}`)} style={{ textDecoration: 'none', color: 'inherit' }}>
                    <span className="art" style={{ background: bg, color: fg }}>
                      <span className={`ic ${typeof lesson.icon === 'string' && /^i-[a-z]+$/.test(lesson.icon) ? lesson.icon : 'i-book'} lg`} aria-hidden="true"></span>
                    </span>
                    <div className="grow">
                      <strong style={{ overflowWrap: 'anywhere' }}>{lesson.title}</strong>
                      <div className="t-sm t-3">{[steps, reward].filter(Boolean).join(' · ')}</div>
                    </div>
                    <span className="ic i-chevron lg" aria-hidden="true"></span>
                  </Link>
                );
              })}
            </section>
          ) : null}

          {open.length ? (
            <section className="col" style={{ gap: 12 }}>
              <div className="row between">
                <h2 className="t-h4" style={{ fontSize: 20 }}>Saving together</h2>
                <Link href={link('/kid/goals')} className="t-sm kid-more">My goals</Link>
              </div>
              {open.slice(0, 2).map((goal) => {
                const pct = goalPercent(goal);
                const mine = /^\d+$/.test(String(goal.mineMicroCcd)) && BigInt(goal.mineMicroCcd) > 0n ? ccd(goal.mineMicroCcd) : null;
                return (
                  <Link key={goal.id} className="card col" href={link('/kid/goals')} style={{ gap: 10, borderWidth: 2, textDecoration: 'none', color: 'inherit' }}>
                    <span className="row" style={{ gap: 8 }}>
                      <span className="ic i-target" aria-hidden="true" style={{ color: 'var(--brand-ink)' }}></span>
                      <strong style={{ fontSize: 18, overflowWrap: 'anywhere' }}>{goal.name}</strong>
                    </span>
                    <div className="progress" role="progressbar" aria-label={`${goal.name}: ${pct} percent saved`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                      <span style={{ width: `${pct}%` }}></span>
                    </div>
                    <span className="t-sm t-2">
                      {pct >= 100 ? 'You got there! ' : ''}{ccd(goal.savedMicroCcd ?? '0')} of {ccd(goal.targetMicroCcd)} CCD saved{mine ? ` · you added ${mine} CCD` : ''}
                    </span>
                  </Link>
                );
              })}
            </section>
          ) : null}

          {agent ? (
            <section className="col" style={{ gap: 4 }}>
              <div className="row between">
                <h2 className="t-h4" style={{ fontSize: 20 }}>What happened</h2>
                {events.length ? <Link href={link('/kid/activity')} className="t-sm kid-more">See all</Link> : null}
              </div>
              {agent.timelineUnavailable ? <p className="t-2">I can’t read your jar story right now. Your money is safe.</p> : null}
              {!agent.timelineUnavailable && !events.length ? <p className="t-2">Nothing yet. Finish a lesson to earn your first money.</p> : null}
              {events.slice(0, 3).map((event) => {
                const row = kidEvent(event, names);
                return (
                  <div key={event.transaction} className="row" style={{ gap: 12, padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                    <span className={`tl-ico ${row.ico}`} style={{ flex: 'none', ...(row.ico === 'no' ? { background: 'var(--warn-soft)', color: 'var(--warn)' } : null) }}><span className={`ic ${row.icon}`} aria-hidden="true"></span></span>
                    <div className="grow">
                      <strong style={{ display: 'block', overflowWrap: 'anywhere' }}>{row.title}</strong>
                      <span className="t-sm t-3">{new Date(event.time).toDateString() === new Date().toDateString() ? `Today ${timeOf(event.time)}` : new Date(event.time).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })}</span>
                    </div>
                    {row.amount ? <span className={`amt ${row.tone}`}>{row.amount}<span className="cur">CCD</span></span> : null}
                  </div>
                );
              })}
            </section>
          ) : null}
        </div>
      </div>
    </ChildShell>
  );
}
