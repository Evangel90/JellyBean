'use client';
// The child's goals: how far each family goal has got, what this child added, and adding more from
// their own jar. Saving is the thing to celebrate here.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Bean } from '@/components/art/Bean';
import { BeanFace } from '@/components/BeanFace';
import { Banner } from '@/components/Bits';
import { ChildShell, kidHref } from '@/components/ChildShell';
import { GoalPicture } from '@/components/goals/GoalPicture';
import { goalAction, percent, remaining } from '@/components/goals/api';
import '@/components/goals/goals.css';
import { ccd, useApi } from '@/lib/live';

// Amounts a child can pick, in microCCD. Only the ones their jar and the goal allow are shown.
const PRESETS = [250_000n, 500_000n, 1_000_000n, 2_000_000n, 5_000_000n];
const CONFETTI = [
  ['6%', '26px', 'var(--bean-grape)', '-30deg', '0ms'], ['19%', '58px', 'var(--bean-tangerine)', '20deg', '90ms'],
  ['33%', '18px', 'var(--bean-cherry)', '40deg', '160ms'], ['48%', '50px', 'var(--bean-honey)', '-15deg', '40ms'],
  ['62%', '22px', 'var(--bean-sky)', '30deg', '210ms'], ['76%', '60px', 'var(--bean-mint)', '-40deg', '120ms'],
  ['89%', '28px', 'var(--bean-grape)', '25deg', '260ms'],
];

/** Amounts as the child reads them on every screen: "0.50 CCD", "2.00 CCD". */
const kid = (micro) => `${ccd(micro)} CCD`;

function words(err) {
  if (err.unsure) return 'I’m not sure if it went in. Please ask your parent or guardian to check before you try again.';
  switch (err.code) {
    case 'not_enough_balance': return 'Your jar does not have enough for that right now. Nothing was taken.';
    case 'agent_paused': return 'Adding is paused right now. Please ask your parent or guardian. Nothing was taken.';
    case 'agent_revoked': case 'agent_cannot_add': return 'You can’t add to this goal. Please ask your parent or guardian. Nothing was taken.';
    case 'above_amount_needed': return 'The goal needs less than that now. Pick a smaller amount. Nothing was taken.';
    case 'goal_not_open': return 'This goal is already full. Nothing was taken.';
    default: return 'That did not work. Nothing was taken from your jar. You can try again later.';
  }
}

function Confetti() {
  return (
    <span className="goal-confetti" aria-hidden="true">
      {CONFETTI.map(([x, y, c, r, d]) => <i key={x} style={{ '--x': x, '--y': y, '--c': c, '--r': r, '--d': d }}></i>)}
    </span>
  );
}

function Chips({ goal, tokenId }) {
  const rows = goal.contributions ?? [];
  const mine = BigInt(goal.mineMicroCcd ?? '0');
  const others = rows.filter((row) => row.member !== tokenId);
  if (goal.historyUnavailable) return <p className="t-sm t-2">I can’t see who added what right now. The total is still right.</p>;
  return (
    <div className="row wrap" style={{ gap: 8 }}>
      <span className="goal-chip me">
        <span className="who"><span className="ic i-check sm" aria-hidden="true"></span></span>
        {mine > 0n ? `You added ${kid(mine)}` : 'You have not added yet'}
      </span>
      {others.map((row) => (
        <span key={row.member} className="goal-chip">
          {row.member === '0' ? (
            <span className="who"><span className="ic i-users sm" aria-hidden="true"></span></span>
          ) : (
            <BeanFace className={`sm av-${row.avatar ?? 'grape'}`} style={{ width: 28, height: 28 }} />
          )}
          {row.member === '0' ? 'Parent or guardian' : row.name} {kid(row.amountMicroCcd)}
        </span>
      ))}
    </div>
  );
}

function GoalCard({ goal, tokenId, agent, jar, busy, onAdd }) {
  const [pick, setPick] = useState(null);
  const pct = percent(goal);
  const left = remaining(goal);
  const reached = goal.status === 'reached';
  const sending = busy === goal.id;
  const paused = agent && agent.status !== 'active';

  const most = jar == null ? 0n : left < jar ? left : jar;
  const options = PRESETS.filter((amount) => amount <= most);
  // The exact rest, when the jar can cover it: one tap finishes the goal.
  if (jar != null && left > 0n && left <= jar && !options.includes(left)) options.push(left);
  const shown = options.slice(-4);
  const chosen = pick != null && shown.includes(pick) ? pick : null;

  return (
    <article className={`card col ${reached ? 'goal-cheer' : ''}`} style={{ gap: 18, borderWidth: 2, borderRadius: 'var(--r-xl)', padding: 'clamp(18px, 4vw, 28px)' }}>
      {reached ? <Confetti /> : null}
      <div className="row" style={{ gap: 16, marginTop: reached ? 64 : 0 }}>
        <GoalPicture picture={goal.picture} size={76} />
        <div className="col" style={{ gap: 2, minWidth: 0 }}>
          <span className="t-sm t-3">Family goal</span>
          <h2 className="t-h3" style={{ overflowWrap: 'anywhere' }}>{goal.name}</h2>
        </div>
      </div>

      {reached ? (
        <div className="col goal-pop" style={{ gap: 6 }}>
          <strong className="t-h2">You did it, together!</strong>
          <p style={{ fontSize: 20 }}>The family saved {kid(goal.savedMicroCcd)} for {goal.name}.</p>
        </div>
      ) : null}

      <div className="col" style={{ gap: 8 }}>
        <div className="progress goal-bar big" role="progressbar" aria-label={`${goal.name}: ${pct} percent saved`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: `${pct}%` }}></span>
        </div>
        <div className="row between wrap" style={{ gap: 6, fontSize: 18 }}>
          <strong>{kid(goal.savedMicroCcd)} of {kid(goal.targetMicroCcd)} saved</strong>
          <span className="t-2">{reached ? 'Goal reached' : `${kid(left)} to go`}</span>
        </div>
      </div>

      <Chips goal={goal} tokenId={tokenId} />

      {reached ? (
        <p className="t-2" style={{ fontSize: 16 }}>Your parent or guardian will use the money for the goal. Saving a bit at a time really works.</p>
      ) : (
        <>
          <hr className="divider" />
          <h3 className="t-h4" style={{ fontSize: 20 }}>Add from my jar</h3>
          {paused ? (
            <p className="t-2" style={{ fontSize: 16 }}>Adding is paused right now. Your parent or guardian can turn it back on.</p>
          ) : jar == null ? (
            <p className="t-2" style={{ fontSize: 16 }}>I’m looking in your jar…</p>
          ) : !shown.length ? (
            <p className="t-2" style={{ fontSize: 16 }}>
              Your jar has {kid(jar)}. That is not enough to add right now. You can earn more with a lesson.
            </p>
          ) : (
            <>
              <div className="goal-amounts" role="group" aria-label="How much to add">
                {shown.map((amount) => (
                  <button key={amount.toString()} type="button" className="btn btn-secondary" aria-pressed={chosen === amount} disabled={Boolean(busy)} onClick={() => setPick(amount)}>
                    + {ccd(amount)}
                  </button>
                ))}
              </div>
              <p className="t-2" style={{ fontSize: 16 }} aria-live="polite">
                {chosen != null ? <>Your jar will have <strong>{kid(jar - chosen)}</strong> left. </> : 'Pick how much to add. '}
                Money in a goal stays there until the family uses it.
              </p>
              <button type="button" className="btn btn-primary" style={{ alignSelf: 'flex-start', maxWidth: '100%', whiteSpace: 'normal', paddingBlock: 12, lineHeight: 1.25 }} disabled={chosen == null || Boolean(busy)} onClick={() => onAdd(goal, chosen)}>
                <span className="ic i-target" aria-hidden="true"></span>
                {sending ? 'Adding…' : chosen != null ? `Add ${kid(chosen)} to the goal` : 'Add to the goal'}
              </button>
              {sending ? <p className="t-2" role="status" style={{ fontSize: 16 }}>I’m putting it in the goal. This takes about half a minute.</p> : null}
            </>
          )}
        </>
      )}
    </article>
  );
}

export default function ChildGoals({ tokenId = '1628' }) {
  const agentApi = useApi(`/agents/${tokenId}`);
  const goalsApi = useApi(`/goals?agent=${tokenId}`);
  const [busy, setBusy] = useState(null); // id of the goal being added to
  const [jarAfter, setJarAfter] = useState(null); // the jar after adding on this screen, until the server catches up
  const [note, setNote] = useState(null); // { kind: 'pos' | 'warn', text }

  const agent = agentApi.data;
  const goals = goalsApi.data?.goals ?? [];
  const active = goals.filter((g) => g.status === 'open' || g.status === 'reached');
  const finished = goals.filter((g) => g.status === 'paid' || g.status === 'cancelled');
  const jarText = jarAfter ?? agent?.balanceMicroCcd ?? null;
  const jar = jarText != null ? BigInt(jarText) : null;
  const reloadGoals = goalsApi.reload;

  // Someone else in the family may add at any time.
  useEffect(() => {
    if (busy) return undefined;
    const timer = setInterval(() => document.visibilityState === 'visible' && reloadGoals(), 20_000);
    return () => clearInterval(timer);
  }, [busy, reloadGoals]);

  const add = async (goal, amount) => {
    setBusy(goal.id);
    setNote(null);
    try {
      const result = await goalAction(`/agents/${tokenId}/goals/${goal.id}/contribute`, { amountMicroCcd: amount.toString() });
      if (jar != null) setJarAfter((jar - amount).toString());
      setNote(
        result.goal?.status === 'reached'
          ? { kind: 'pos', text: `You added ${kid(amount)} and the goal is full. Well done!` }
          : { kind: 'pos', text: `You added ${kid(amount)} to ${goal.name}. Nice saving!` },
      );
    } catch (err) {
      setNote({ kind: 'warn', text: words(err) });
    } finally {
      setBusy(null);
      reloadGoals();
    }
  };

  return (
    <ChildShell
      current="goals"
      agent={tokenId}
      title="Goals"
      avatar={agent?.profile?.avatar ?? 'tangerine'}
      aside={
        <span className="row" style={{ gap: 6 }}>
          <span className="t-sm t-3 hide-phone">My jar</span>
          {jarText != null ? (
            <span className="amt" style={{ fontSize: 20 }}>{ccd(jarText)}<span className="cur">CCD</span></span>
          ) : (
            <span className="sk" style={{ width: 72, height: 24 }} aria-hidden="true"></span>
          )}
        </span>
      }
    >
      {goalsApi.error && !goalsApi.data ? (
        <Banner kind="warn">
          <strong>I can’t see the goals right now.</strong> It’s not your fault.{' '}
          <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 8 }} onClick={goalsApi.reload}>Try again</button>
        </Banner>
      ) : null}
      {agentApi.error && !agent ? (
        <Banner kind="warn"><strong>I can’t see your jar right now.</strong> You can look at the goals, but we can’t add yet.</Banner>
      ) : null}
      {note ? (
        <div className={`banner ${note.kind}`} role="status" style={{ fontSize: 17, alignItems: 'center' }}>
          <span className={`ic ${note.kind === 'pos' ? 'i-check' : 'i-info'} lg`} aria-hidden="true"></span>
          <div>{note.text}</div>
        </div>
      ) : null}

      {goalsApi.loading && !goalsApi.data ? <div className="sk" style={{ height: 360, borderRadius: 'var(--r-xl)' }} aria-hidden="true"></div> : null}

      {active.map((goal) => (
        <GoalCard key={goal.id} goal={goal} tokenId={tokenId} agent={agent} jar={jar} busy={busy} onAdd={add} />
      ))}

      {goalsApi.data && !active.length ? (
        <section className="card col" style={{ alignItems: 'center', textAlign: 'center', gap: 12, padding: '40px 24px', borderWidth: 2, borderRadius: 'var(--r-xl)' }}>
          <Bean color="mint" face mood="happy" size={96} />
          <h2 className="t-h3">{finished.length ? 'No goals right now' : 'No goals yet'}</h2>
          <p className="t-2" style={{ maxWidth: 420 }}>
            A goal is something the whole family saves for. Ask your parent or guardian to start one. Then you can add to it from your jar.
          </p>
          <Link className="btn btn-secondary" href={kidHref('/kid', tokenId)}>Back to home</Link>
        </section>
      ) : null}

      {finished.length ? (
        <section className="card col" style={{ gap: 14, borderWidth: 2, borderRadius: 'var(--r-xl)' }}>
          <h2 className="t-h4" style={{ fontSize: 20 }}>Finished goals</h2>
          {finished.map((goal) => (
            <div key={goal.id} className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
              <GoalPicture picture={goal.picture} size={48} />
              <div className="col" style={{ gap: 2, minWidth: 0 }}>
                <strong style={{ overflowWrap: 'anywhere' }}>{goal.name}</strong>
                <span className="t-2" style={{ fontSize: 16 }}>
                  {goal.status === 'paid'
                    ? `The family saved ${kid(goal.savedMicroCcd)}.${BigInt(goal.mineMicroCcd ?? '0') > 0n ? ` You added ${kid(goal.mineMicroCcd)}.` : ''}`
                    : 'This goal was stopped. The money went back to the family, not to your jar. Your parent or guardian can tell you more.'}
                </span>
              </div>
            </div>
          ))}
        </section>
      ) : null}
    </ChildShell>
  );
}
