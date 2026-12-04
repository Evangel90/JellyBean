'use client';
// Lessons for the parent: how far each child has got, what has been paid in rewards, and the settings
// for each topic (its reward, and whether the children see it at all).
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { BeanFace } from '@/components/BeanFace';
import { Amount, Banner, ExplorerLink, StatusPill } from '@/components/Bits';
import { kidHref } from '@/components/ChildShell';
import { toMicro, toneOf, updateLesson } from '@/components/lessons/api';
import { ParentShell } from '@/components/ParentShell';
import { band, ccd, clock, shortHash, useApi } from '@/lib/live';

function ChildCard({ child }) {
  const { profile } = child;
  const percent = child.total ? Math.round((child.finished / child.total) * 100) : 0;
  return (
    <article className="card col" style={{ gap: 14, minWidth: 0 }}>
      <div className="row between" style={{ alignItems: 'flex-start' }}>
        <div className="row" style={{ minWidth: 0 }}>
          <BeanFace className={`av-${profile.avatar}`} />
          <div style={{ minWidth: 0 }}>
            <h2 className="t-h4">{profile.agent}</h2>
            <span className="t-sm t-2" style={{ display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{profile.child}’s agent</span>
            <span className="t-xs t-3" style={{ display: 'block', whiteSpace: 'nowrap' }}>Ages {band(child.ageBand)}</span>
          </div>
        </div>
        {child.status === 'active' ? null : <StatusPill status={child.status} />}
      </div>
      <div className="col" style={{ gap: 6 }}>
        <div className="row between t-sm"><span className="t-2">Finished</span><strong>{child.finished} of {child.total}</strong></div>
        <div className="progress" role="progressbar" aria-label={`${profile.child}’s lessons finished`} aria-valuemin={0} aria-valuemax={child.total} aria-valuenow={child.finished}>
          <span style={{ width: `${percent}%` }}></span>
        </div>
      </div>
      <div className="row between t-sm"><span className="t-2">Rewards paid</span><Amount value={`+${ccd(child.paidMicroCcd)}`} className="pos" /></div>
      <div className="row between t-sm"><span className="t-2">Earned today</span><Amount value={ccd(child.earnedTodayMicroCcd)} /></div>
      {child.status === 'revoked' ? <p className="t-xs t-3">This agent is revoked, so it earns no rewards.</p> : null}
      <hr className="divider" />
      {child.done.length ? (
        <ul className="col" style={{ gap: 8, listStyle: 'none', margin: 0, padding: 0 }}>
          {child.done.map((d) => (
            <li key={d.lessonId} className="row between wrap" style={{ gap: 6 }}>
              <span className="t-sm" style={{ minWidth: 0 }}>
                <strong>{d.title}</strong> <span className="t-3">· {clock(d.at)} · +{ccd(d.rewardMicroCcd)} CCD</span>
              </span>
              {d.explorerUrl ? <ExplorerLink href={d.explorerUrl}>{shortHash(d.transaction)}</ExplorerLink> : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="t-sm t-3">No lessons finished yet.</p>
      )}
      {child.status === 'revoked' ? null : (
        <div className="row wrap">
          <Link className="btn btn-ghost btn-sm" href={kidHref('/kid/lesson', child.tokenId)}>Open {profile.child}’s lessons <span className="ic i-chevron sm" aria-hidden="true"></span></Link>
        </div>
      )}
    </article>
  );
}

function TopicRow({ lesson, maxMicro, onSaved }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);
  const [enabled, setEnabled] = useState(lesson.enabled);
  const inputId = `reward-${lesson.id}`;
  const changeButton = useRef(null);
  const wasEditing = useRef(false);
  // Closing the editor puts the keyboard back on the button that opened it.
  useEffect(() => {
    if (!editing && wasEditing.current) changeButton.current?.focus();
    wasEditing.current = editing;
  }, [editing]);
  const close = () => {
    setEditing(false);
    setProblem(null);
  };

  const run = async (changes, after) => {
    setBusy(true);
    setProblem(null);
    try {
      await updateLesson(lesson.id, changes);
      after?.();
      onSaved();
    } catch (error) {
      if ('enabled' in changes) setEnabled(lesson.enabled);
      setProblem(error.code === 'reward_too_large' ? `The most a lesson can pay is ${ccd(maxMicro)} CCD.` : `That was not saved (${error.message}).`);
    } finally {
      setBusy(false);
    }
  };

  const saveReward = (event) => {
    event.preventDefault();
    const micro = toMicro(text);
    if (micro === null) return void setProblem('Type an amount such as 0.50.');
    if (BigInt(micro) > BigInt(maxMicro)) return void setProblem(`The most a lesson can pay is ${ccd(maxMicro)} CCD.`);
    if (busy) return;
    if (micro === lesson.rewardMicroCcd) return void close(); // nothing changed
    void run({ rewardMicroCcd: micro }, close);
  };

  const toggle = () => {
    if (busy) return;
    const nextValue = !enabled;
    setEnabled(nextValue);
    void run({ enabled: nextValue });
  };

  return (
    <li className="col" style={{ gap: 10, padding: '16px 0', borderTop: '1px solid var(--border)' }}>
      <div className="row" style={{ gap: 14, alignItems: 'flex-start' }}>
        <span style={{ ...toneOf(lesson.tone), width: 44, height: 44, borderRadius: 'var(--r-md)', display: 'grid', placeItems: 'center', flex: 'none', opacity: enabled ? 1 : 0.5 }}>
          <span className={`ic ${lesson.icon}`} aria-hidden="true"></span>
        </span>
        <div className="grow">
          <strong style={{ display: 'block' }}>{lesson.title}</strong>
          <span className="t-sm t-2" style={{ display: 'block' }}>{lesson.summary}</span>
          <span className="t-xs t-3">{lesson.steps} steps · {lesson.questions} questions</span>
        </div>
        <button type="button" role="switch" aria-checked={enabled} aria-label={`Show “${lesson.title}” to the children`} disabled={busy} onClick={toggle} className={`switch ${enabled ? 'on' : ''}`} style={{ background: 'none', border: 0, padding: 0, color: 'inherit', font: 'inherit', flex: 'none', minHeight: 44, minWidth: 44, justifyContent: 'flex-end' }}>
          <span className="track"></span>
          <span className="t-sm hide-phone" style={{ minWidth: 24 }}>{enabled ? 'On' : 'Off'}</span>
        </button>
      </div>
      {editing ? (
        <form className="row wrap" style={{ gap: 8, paddingLeft: 58 }} onSubmit={saveReward} noValidate onKeyDown={(e) => e.key === 'Escape' && !busy && close()}>
          <label className="t-sm" htmlFor={inputId} style={{ fontWeight: 650 }}>Reward</label>
          <span className="input-group" style={{ width: 140, flex: 'none' }}>
            <input id={inputId} inputMode="decimal" autoComplete="off" autoFocus value={text} onChange={(e) => setText(e.target.value)} aria-describedby={`${inputId}-hint`} />
            <span className="unit">CCD</span>
          </span>
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
          <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={close}>Cancel</button>
          <span id={`${inputId}-hint`} className="t-xs t-3" style={{ flexBasis: '100%' }}>From 0 to {ccd(maxMicro)} CCD. Applies to lessons finished from now on.</span>
        </form>
      ) : (
        <div className="row wrap" style={{ gap: 8, paddingLeft: 58 }}>
          <span className="t-sm t-2">Reward</span>
          <Amount value={ccd(lesson.rewardMicroCcd)} />
          <button type="button" ref={changeButton} className="btn btn-ghost btn-sm" onClick={() => { setText(ccd(lesson.rewardMicroCcd)); setProblem(null); setEditing(true); }} aria-label={`Change the reward for “${lesson.title}”`}>
            <span className="ic i-pencil sm" aria-hidden="true"></span>Change
          </button>
        </div>
      )}
      {problem ? <p className="t-sm" role="alert" style={{ color: 'var(--neg)', paddingLeft: 58 }}>{problem}</p> : null}
    </li>
  );
}

export default function Lessons() {
  const { data, error, loading, reload } = useApi('/lessons/overview');
  const children = data?.children ?? [];
  const lessons = data?.lessons ?? [];
  const on = lessons.filter((lesson) => lesson.enabled).length;
  const notReady = error?.status === 404;

  return (
    <ParentShell current="lessons" title="Lessons" crumbs={[{ label: 'Lessons' }]}>
      <div className="section-head">
        <div className="col" style={{ gap: 4 }}>
          <h1 className="t-h2">Lessons</h1>
          <p className="t-2" style={{ maxWidth: 640 }}>Short money lessons your children read with their agent. Getting every question right pays a small reward from the family jar, once per lesson.</p>
        </div>
      </div>

      {error ? (
        <Banner kind="neg">
          <strong>{notReady ? 'Lessons are not switched on for this server yet.' : 'The lessons could not be loaded.'}</strong> {notReady ? 'The API needs a restart to pick them up.' : `${error.message}.`}{' '}
          <button type="button" className="btn btn-ghost btn-sm" onClick={reload}>Try again</button>
        </Banner>
      ) : null}

      <div className="split">
        <div className="col" style={{ gap: 20, minWidth: 0 }}>
          <div className="g2">
            {loading && !data ? (
              <>
                <div className="card sk" style={{ height: 260 }} aria-hidden="true"></div>
                <div className="card sk" style={{ height: 260 }} aria-hidden="true"></div>
              </>
            ) : null}
            {children.map((child) => <ChildCard key={child.tokenId} child={child} />)}
            {data && !children.length ? (
              <article className="card col" style={{ gap: 10, alignItems: 'flex-start' }}>
                <h2 className="t-h4">No children yet</h2>
                <p className="t-sm t-2">Lessons appear for a child once they have an agent.</p>
                <Link className="btn btn-primary btn-sm" href="/parent/agents/new">Add a child</Link>
              </article>
            ) : null}
          </div>

          {data ? (
            <section className="card" style={{ paddingBottom: 8 }}>
              <div className="section-head" style={{ paddingBottom: 12 }}>
                <h2 className="t-h4">Topics</h2>
                <span className="t-sm t-3">{on} of {lessons.length} on · switch one off to hide it from every child</span>
              </div>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {lessons.map((lesson) => <TopicRow key={lesson.id} lesson={lesson} maxMicro={data.maxRewardMicroCcd} onSaved={reload} />)}
              </ul>
            </section>
          ) : null}
        </div>

        <aside className="col" style={{ gap: 20, minWidth: 0 }}>
          <section className="card col" style={{ gap: 10 }}>
            <div className="row between"><h2 className="t-label">Rewards paid</h2><span className="testnet">Testnet</span></div>
            <Amount value={data ? `+${ccd(data.totalPaidMicroCcd)}` : '—'} className="xl pos" />
            <span className="t-sm t-2">Paid from the family jar to your children’s agents, for all lessons so far.</span>
            <Link className="btn btn-secondary btn-sm" href="/parent/treasury" style={{ alignSelf: 'flex-start' }}>Family jar</Link>
          </section>
          <section className="card col" style={{ gap: 10 }}>
            <h2 className="t-label">How rewards work</h2>
            <ul className="col t-sm t-2" style={{ gap: 8, margin: 0, paddingLeft: 18 }}>
              <li>A lesson pays once per child, when every question is right. A child can try as many times as they like.</li>
              <li>One child can earn at most {data ? ccd(data.dailyCapMicroCcd) : '2.00'} CCD a day from lessons.</li>
              <li>A new topic pays {data ? ccd(data.defaultRewardMicroCcd) : '0.50'} CCD until you change it. The most a lesson can pay is {data ? ccd(data.maxRewardMicroCcd) : '2.00'} CCD.</li>
              <li>A revoked agent earns nothing.</li>
              <li>Each reward is a payment on Concordium with a note naming the lesson, so it shows in the timeline.</li>
            </ul>
          </section>
        </aside>
      </div>
    </ParentShell>
  );
}
