'use client';
// A money lesson for the child: read one step at a time, answer the questions, then either look again
// at the ones that were not right or watch the reward land in the jar. The server does the marking.
// Without a lesson in the address this screen lists the lessons to pick from.
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Bean } from '@/components/art/Bean';
import { Banner } from '@/components/Bits';
import { ChildShell, kidHref } from '@/components/ChildShell';
import { completeLesson, toneOf } from '@/components/lessons/api';
import { RewardMoment } from '@/components/lessons/RewardMoment';
import { ccd, useApi } from '@/lib/live';

const CARD = { gap: 20, borderWidth: 2, borderRadius: 'var(--r-xl)', padding: 'clamp(20px, 5vw, 32px)' };
const FRAME = { width: '100%', maxWidth: 720, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 };
const BIG = { fontSize: 'clamp(19px, 4.6vw, 24px)', lineHeight: 1.45, fontWeight: 600 };

const earnLine = (lesson) => (BigInt(lesson.rewardMicroCcd) > 0n ? `earn ${ccd(lesson.rewardMicroCcd)} CCD` : 'no reward');

/** Moves keyboard and screen-reader focus to the new heading whenever the view changes. */
function useFocusOn(key) {
  const ref = useRef(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    ref.current?.focus();
  }, [key]);
  return ref;
}

function LessonList({ tokenId }) {
  const { data, error, loading, reload } = useApi(`/lessons?agent=${tokenId}`);
  const lessons = (data?.lessons ?? []).filter((lesson) => lesson.enabled);
  const todo = lessons.filter((lesson) => lesson.status !== 'done');
  const capped = data && todo.length > 0 && BigInt(data.earnedTodayMicroCcd) >= BigInt(data.dailyCapMicroCcd);

  return (
    <ChildShell agent={tokenId} title="Lessons" back="/kid">
      <div style={FRAME}>
        <div className="col" style={{ gap: 6 }}>
          <h1 className="t-h3">Pick a lesson</h1>
          <p className="t-2">Read the steps. Get every question right. Then a reward goes in your jar.</p>
        </div>
        {error ? (
          <Banner kind="warn">
            The lessons did not load. <button type="button" className="btn btn-ghost btn-sm" onClick={reload}>Try again</button>
          </Banner>
        ) : null}
        {capped ? <Banner kind="info" icon="i-info">You have earned all your lesson rewards for today. You can still read a lesson. Rewards start again tomorrow.</Banner> : null}
        {loading && !data ? (
          <>
            <div className="card sk" style={{ height: 92 }} aria-hidden="true"></div>
            <div className="card sk" style={{ height: 92 }} aria-hidden="true"></div>
            <div className="card sk" style={{ height: 92 }} aria-hidden="true"></div>
          </>
        ) : null}
        {data && !lessons.length ? <p className="card t-2">There are no lessons switched on right now. Ask your parent or guardian.</p> : null}
        <ul className="col" style={{ gap: 12, listStyle: 'none', margin: 0, padding: 0 }}>
          {lessons.map((lesson) => {
            const done = lesson.status === 'done';
            return (
              <li key={lesson.id}>
                <Link className="lesson" href={kidHref(`/kid/lesson?lesson=${lesson.id}`, tokenId)} style={{ textDecoration: 'none', color: 'inherit' }}>
                  <span className="art" style={toneOf(lesson.tone)}><span className={`ic ${lesson.icon} lg`} aria-hidden="true"></span></span>
                  <span className="grow">
                    <strong style={{ display: 'block' }}>{lesson.title}</strong>
                    <span className="t-sm t-3" style={{ display: 'block' }}>
                      {done ? `Done · you earned ${ccd(lesson.paidMicroCcd ?? '0')} CCD` : `${lesson.steps} steps · ${earnLine(lesson)}`}
                    </span>
                  </span>
                  {done ? (
                    <span className="pill pill-active hide-phone" style={{ flex: 'none' }}><span className="ic i-check" aria-hidden="true"></span>Done</span>
                  ) : (
                    <span className="ic i-chevron lg" aria-hidden="true" style={{ flex: 'none' }}></span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </ChildShell>
  );
}

function ProgressBar({ at, total }) {
  return (
    <div
      role="progressbar"
      aria-label="How far you are in this lesson"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={at}
      style={{ display: 'grid', gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))`, gap: 5 }}
    >
      {Array.from({ length: total }, (_, i) => (
        <span key={i} style={{ height: 10, borderRadius: 999, background: i < at ? 'var(--bean-mint)' : 'var(--surface-3)' }}></span>
      ))}
    </div>
  );
}

function Player({ tokenId, lessonId }) {
  const lessonApi = useApi(`/lessons/${encodeURIComponent(lessonId)}?agent=${tokenId}`);
  const agentApi = useApi(`/agents/${tokenId}`);
  const lesson = lessonApi.data;
  const bean = agentApi.data?.profile?.agent ?? 'Your bean';
  const beanColor = agentApi.data?.profile?.avatar ?? 'grape';

  // view: learn | quiz | sending | again | paid | already | cap | error
  const [view, setView] = useState('learn');
  const [step, setStep] = useState(0);
  const [picks, setPicks] = useState([]); // option index per question
  const [asking, setAsking] = useState([]); // question indexes still to answer, in order
  const [at, setAt] = useState(0); // position in `asking`
  const [result, setResult] = useState(null);
  const [problem, setProblem] = useState(null);
  const heading = useFocusOn(`${view}:${step}:${asking[at] ?? ''}`);

  const moreLessons = kidHref('/kid/lesson', tokenId);

  if (lessonApi.error && !lesson) {
    const missing = lessonApi.error.status === 404;
    return (
      <ChildShell agent={tokenId} title="Lesson" back="/kid">
        <div style={FRAME}>
          <div className="card col" style={{ ...CARD, alignItems: 'flex-start' }}>
            <h1 className="t-h3">{missing ? 'We could not find that lesson' : 'This lesson did not load'}</h1>
            <p className="t-2">{missing ? 'It may have a new name. Pick one from the list.' : 'Check the internet and try again.'}</p>
            <div className="row wrap">
              {missing ? null : <button type="button" className="btn btn-primary" onClick={lessonApi.reload}>Try again</button>}
              <Link className="btn btn-secondary" href={moreLessons}>All lessons</Link>
            </div>
          </div>
        </div>
      </ChildShell>
    );
  }

  if (!lesson) {
    return (
      <ChildShell agent={tokenId} title="Lesson" back="/kid">
        <div style={FRAME}><div className="card sk" style={{ height: 320 }} aria-hidden="true"></div></div>
      </ChildShell>
    );
  }

  if (!lesson.enabled) {
    return (
      <ChildShell agent={tokenId} title={lesson.title} back="/kid">
        <div style={FRAME}>
          <div className="card col" style={{ ...CARD, alignItems: 'flex-start' }}>
            <h1 className="t-h3">This lesson is switched off</h1>
            <p className="t-2">Your parent or guardian has put it away for now. There are other lessons to try.</p>
            <Link className="btn btn-primary" href={moreLessons}>All lessons</Link>
          </div>
        </div>
      </ChildShell>
    );
  }

  const steps = lesson.steps;
  const questions = lesson.questions;
  const total = steps.length + questions.length;
  const wasDone = lesson.status === 'done';
  const reward = BigInt(lesson.rewardMicroCcd);
  const answered = questions.length - asking.length + at;
  const progress = view === 'learn' ? step + 1 : view === 'quiz' ? steps.length + answered + 1 : view === 'again' ? steps.length + (result?.correct ?? 0) : total;

  const startQuiz = (which) => {
    // Questions being asked again start with nothing picked.
    if (which.length < questions.length) setPicks((old) => old.map((pick, i) => (which.includes(i) ? undefined : pick)));
    setAsking(which);
    setAt(0);
    setView('quiz');
  };

  const send = async (answers) => {
    setView('sending');
    try {
      const answer = await completeLesson(tokenId, lesson.id, answers);
      setResult(answer);
      setView(answer.outcome === 'paid' ? 'paid' : answer.outcome === 'try_again' ? 'again' : answer.outcome === 'already_done' ? 'already' : 'cap');
    } catch (error) {
      setProblem(error);
      setView('error');
    }
  };

  const question = view === 'quiz' ? questions[asking[at]] : null;
  const pick = question ? picks[asking[at]] : undefined;
  const explanation = view === 'quiz' && result?.outcome === 'try_again' ? result.wrong.find((w) => w.question === asking[at])?.explanation : null;

  const next = () => {
    if (at + 1 < asking.length) return void setAt(at + 1);
    void send(questions.map((_, i) => picks[i]));
  };
  const back = () => {
    if (at > 0) return void setAt(at - 1);
    if (asking.length === questions.length) {
      setStep(steps.length - 1);
      setView('learn');
    }
  };

  return (
    <ChildShell agent={tokenId} title={lesson.title} back="/kid">
      <div style={FRAME}>
        <ProgressBar at={Math.min(progress, total)} total={total} />

        {view === 'learn' ? (
          <section className="card col" style={CARD} aria-live="polite">
            <div className="row between wrap" style={{ gap: 8 }}>
              <span className="t-label" style={{ fontSize: 14 }}>Step {step + 1} of {steps.length}</span>
              {wasDone ? (
                <span className="pill pill-active"><span className="ic i-check" aria-hidden="true"></span>You did this one</span>
              ) : reward > 0n ? (
                <span className="pill pill-verified"><span className="ic i-gift" aria-hidden="true"></span>Earn {ccd(reward)} CCD</span>
              ) : null}
            </div>
            <div className="row" style={{ gap: 16, alignItems: 'flex-start' }}>
              <span className="art hide-phone" style={{ ...toneOf(lesson.tone), width: 56, height: 56, borderRadius: 'var(--r-md)', display: 'grid', placeItems: 'center', flex: 'none' }}>
                <span className={`ic ${lesson.icon} lg`} aria-hidden="true"></span>
              </span>
              <h1 ref={heading} tabIndex={-1} style={{ ...BIG, outline: 'none', minWidth: 0 }}>{steps[step]}</h1>
            </div>
            <div className="row wrap" style={{ gap: 12 }}>
              {step > 0 ? <button type="button" className="btn btn-secondary" onClick={() => setStep(step - 1)}>Back</button> : null}
              {step + 1 < steps.length ? (
                <button type="button" className="btn btn-primary" style={{ flex: '1 1 160px' }} onClick={() => setStep(step + 1)}>Next</button>
              ) : (
                <button type="button" className="btn btn-primary" style={{ flex: '1 1 160px' }} onClick={() => startQuiz(questions.map((_, i) => i))}>
                  I am ready for the questions
                </button>
              )}
            </div>
          </section>
        ) : null}

        {view === 'quiz' && question ? (
          <section className="card col" style={CARD}>
            <span className="t-label" style={{ fontSize: 14 }}>
              {asking.length === questions.length ? `Question ${at + 1} of ${questions.length}` : `Look again · ${at + 1} of ${asking.length}`}
            </span>
            <h1 ref={heading} tabIndex={-1} id="lsn-question" style={{ ...BIG, outline: 'none' }}>{question.ask}</h1>
            {explanation ? <Banner kind="info" icon="i-info">{explanation}</Banner> : null}
            <div role="radiogroup" aria-labelledby="lsn-question" className="col" style={{ gap: 10 }}>
              {question.options.map((option, i) => {
                const chosen = pick === i;
                return (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={chosen}
                    onClick={() => setPicks((old) => Object.assign([...old], { [asking[at]]: i }))}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 12, minHeight: 60, padding: '12px 16px', textAlign: 'left', cursor: 'pointer',
                      font: 'inherit', fontSize: 18, fontWeight: 600, color: 'var(--text)', borderRadius: 'var(--r-lg)',
                      background: chosen ? 'var(--brand-soft)' : 'var(--surface)',
                      border: `2px solid ${chosen ? 'var(--brand)' : 'var(--border-strong)'}`,
                    }}
                  >
                    <span aria-hidden="true" style={{ width: 24, height: 24, borderRadius: '50%', flex: 'none', display: 'grid', placeItems: 'center', border: `2px solid ${chosen ? 'var(--brand)' : 'var(--border-strong)'}`, background: 'var(--surface)' }}>
                      {chosen ? <span style={{ width: 12, height: 12, borderRadius: '50%', background: 'var(--brand)' }}></span> : null}
                    </span>
                    <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{option}</span>
                  </button>
                );
              })}
            </div>
            <div className="row wrap" style={{ gap: 12 }}>
              {at > 0 || asking.length === questions.length ? <button type="button" className="btn btn-secondary" onClick={back}>Back</button> : null}
              <button type="button" className="btn btn-primary" style={{ flex: '1 1 160px' }} disabled={pick === undefined} onClick={next}>
                {at + 1 < asking.length ? 'Next' : 'Finish lesson'}
              </button>
            </div>
          </section>
        ) : null}

        {view === 'sending' ? (
          <section className="card col" style={{ ...CARD, alignItems: 'center', textAlign: 'center' }} role="status">
            <Bean color={beanColor} face mood="calm" size={96} />
            <h1 ref={heading} tabIndex={-1} className="t-h3" style={{ outline: 'none' }}>{bean} is checking your answers</h1>
            <p className="t-2">If they are all right, your reward is sent to your jar. That can take half a minute. Stay on this page.</p>
          </section>
        ) : null}

        {view === 'again' && result ? (
          <section className="card col" style={CARD} role="status">
            <div className="row" style={{ gap: 16 }}>
              <Bean color={beanColor} face mood="wink" size={72} />
              <div className="col" style={{ gap: 4, minWidth: 0 }}>
                <h1 ref={heading} tabIndex={-1} className="t-h3" style={{ outline: 'none' }}>Good try. You got {result.correct} of {result.total}.</h1>
                <p className="t-2">{result.wrong.length === 1 ? 'One question needs another look.' : `${result.wrong.length} questions need another look.`} You can try as many times as you like.</p>
              </div>
            </div>
            <ul className="col" style={{ gap: 10, listStyle: 'none', margin: 0, padding: 0 }}>
              {result.wrong.map((w) => (
                <li key={w.question} className="banner warn" style={{ flexDirection: 'column', gap: 4 }}>
                  <strong>{questions[w.question]?.ask}</strong>
                  <span>{w.explanation}</span>
                </li>
              ))}
            </ul>
            <div className="row wrap" style={{ gap: 12 }}>
              <button type="button" className="btn btn-primary" style={{ flex: '1 1 160px' }} onClick={() => startQuiz(result.wrong.map((w) => w.question))}>Try again</button>
              <button type="button" className="btn btn-secondary" onClick={() => { setStep(0); setView('learn'); }}>Read the steps again</button>
            </div>
          </section>
        ) : null}

        {view === 'paid' && result ? (
          <section className="card col" style={{ ...CARD, alignItems: 'center', textAlign: 'center' }} role="status">
            <h1 ref={heading} tabIndex={-1} className="t-h2" style={{ outline: 'none' }}>Lesson done!</h1>
            <p className="t-2" style={{ fontSize: 18 }}>
              {BigInt(result.rewardMicroCcd) > 0n ? `Every answer was right. You earned ${ccd(result.rewardMicroCcd)} CCD.` : 'Every answer was right.'}
            </p>
            {BigInt(result.rewardMicroCcd) > 0n ? (
              <RewardMoment
                rewardMicroCcd={result.rewardMicroCcd}
                beforeMicroCcd={result.balanceBeforeMicroCcd}
                afterMicroCcd={result.balanceMicroCcd}
                explorerUrl={result.explorerUrl}
                transaction={result.transaction}
              />
            ) : (
              <Bean color={beanColor} face size={96} />
            )}
            <div className="row wrap" style={{ gap: 12, justifyContent: 'center', width: '100%' }}>
              <Link className="btn btn-primary" style={{ flex: '1 1 160px' }} href={kidHref('/kid/activity', tokenId)}>See my jar</Link>
              <Link className="btn btn-secondary" style={{ flex: '1 1 160px' }} href={moreLessons}>More lessons</Link>
            </div>
          </section>
        ) : null}

        {view === 'already' && result ? (
          <section className="card col" style={{ ...CARD, alignItems: 'center', textAlign: 'center' }} role="status">
            <Bean color={beanColor} face size={96} />
            <h1 ref={heading} tabIndex={-1} className="t-h3" style={{ outline: 'none' }}>All right again!</h1>
            <p className="t-2">You already got the reward for this lesson, so there is no new one. Good practice.</p>
            <Link className="btn btn-primary" href={moreLessons}>More lessons</Link>
          </section>
        ) : null}

        {view === 'cap' && result ? (
          <section className="card col" style={{ ...CARD, alignItems: 'center', textAlign: 'center' }} role="status">
            <Bean color={beanColor} face size={96} />
            <h1 ref={heading} tabIndex={-1} className="t-h3" style={{ outline: 'none' }}>Every answer was right!</h1>
            <p className="t-2">
              You have earned all your lesson rewards for today ({ccd(result.dailyCapMicroCcd)} CCD a day). Do the questions again tomorrow to get this one.
            </p>
            <Link className="btn btn-primary" href={moreLessons}>More lessons</Link>
          </section>
        ) : null}

        {view === 'error' ? (
          <section className="card col" style={{ ...CARD, alignItems: 'flex-start' }} role="alert">
            <h1 ref={heading} tabIndex={-1} className="t-h3" style={{ outline: 'none' }}>{problem?.unsure ? 'We are not sure the reward arrived' : 'That did not work'}</h1>
            <p className="t-2">
              {problem?.code === 'agent_revoked' ? `${bean} has been switched off, so it cannot earn rewards. Ask your parent or guardian.`
                : problem?.code === 'lesson_off' ? 'This lesson was switched off. Ask your parent or guardian.'
                : problem?.code === 'reward_in_progress' ? 'Your reward is already on its way. Look in your jar in a minute.'
                : problem?.code === 'not_your_agent' || problem?.code === 'not_found' ? 'This jar is not part of your family here, so it cannot earn rewards.'
                : problem?.unsure ? 'Look in your jar in a minute. If the reward is not there, do the questions again. You will not be paid twice.'
                : 'Your answers are safe to send again. Nothing was paid.'}
            </p>
            <div className="row wrap" style={{ gap: 12 }}>
              {['agent_revoked', 'lesson_off', 'not_your_agent', 'not_found'].includes(problem?.code) ? null : (
                <button type="button" className="btn btn-primary" onClick={() => void send(questions.map((_, i) => picks[i]))}>Send my answers again</button>
              )}
              <Link className="btn btn-secondary" href={kidHref('/kid/activity', tokenId)}>See my jar</Link>
            </div>
          </section>
        ) : null}
      </div>
    </ChildShell>
  );
}

/** @param {{ tokenId?: string, lessonId?: string | null }} props */
export default function LessonPlayer({ tokenId = '1628', lessonId = null }) {
  return lessonId ? <Player key={`${tokenId}:${lessonId}`} tokenId={tokenId} lessonId={lessonId} /> : <LessonList tokenId={tokenId} />;
}
