'use client';
// GENERATED from design/LessonPlayer.dc.html. Remove this line once you edit the file by hand, so a re-import leaves it alone.
import Link from 'next/link';
import { Fragment } from 'react';
import { DCLogic, useDC } from '@/lib/dc';

class Logic extends DCLogic {
  renderVals() {
    const s = this.state || {};
    const step = s.step || this.props.step || 'learn';
    const is = { learn: step === 'learn', quiz: step === 'quiz', reward: step === 'reward' };
    const go = { quiz: () => this.setState({ step: 'quiz' }), reward: () => this.setState({ step: 'reward' }) };
    const stepNo = step === 'learn' ? 2 : step === 'quiz' ? 4 : 5;
    const dots = [1,2,3,4,5].map((n) => ({ bg: n <= stepNo ? 'var(--pos)' : 'var(--surface-3)' }));
    const pick = s.pick ?? (step === 'quiz' && this.props.step === 'quiz' ? 1 : null);
    const A = ['A new game', 'Lunch for school', 'A sticker pack'];
    const answers = A.map((text, i) => {
      const chosen = pick === i, right = i === 1;
      return {
        text, chosen, checked: chosen ? 'true' : 'false', pick: () => this.setState({ pick: i }),
        bg: chosen ? (right ? 'var(--pos-soft)' : 'var(--warn-soft)') : 'var(--surface)',
        border: chosen ? (right ? 'var(--pos)' : 'var(--warn)') : 'var(--border-strong)',
        icon: chosen ? (right ? 'i-check' : 'i-info') : '', mark: chosen ? (right ? 'Yes!' : 'Not quite') : '',
        markColor: right ? 'var(--pos)' : 'var(--warn)'
      };
    });
    const answered = pick != null;
    const fb = pick === 1 ? { cls: 'pos', icon: 'i-check', text: 'Yes! Lunch is a need. The others can wait.' } : { cls: 'warn', icon: 'i-info', text: 'Good try. Lunch is a need, so it comes first.' };
    return { theme: this.props.theme ?? 'light', is, go, stepNo, dots, answers, answered, fb };
  }
}

export default function LessonPlayer(props) {
  const v = useDC(Logic, props);
  return (
    <>
      <div className="jb child" data-theme={v.theme} style={{ width: "100%", display: "flex", flexDirection: "column" }}>
        <header style={{ display: "flex", alignItems: "center", gap: "14px", padding: "16px clamp(16px, 3vw, 32px)" }}>
          <Link className="btn btn-ghost btn-icon" href="/kid" aria-label="Close lesson">
            <span className="ic i-x lg" aria-hidden="true"></span>
          </Link>
          <div className="grow" style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: "6px" }} role="progressbar" aria-label="Lesson progress" aria-valuenow={v.stepNo} aria-valuemin="1" aria-valuemax="5">
            {(v.dots ?? []).map((d, i0) => (
              <Fragment key={i0}>
                <span style={{ height: "10px", borderRadius: "999px", background: d.bg }}></span>
              </Fragment>
            ))}
          </div>
          <span className="t-sm t-3" style={{ whiteSpace: "nowrap" }}>
            Needs and wants
          </span>
        </header>
        <main style={{ flex: "1", display: "grid", placeItems: "center", padding: "16px clamp(16px, 3vw, 32px) 32px" }}>
          <div style={{ width: "100%", maxWidth: "720px", display: "flex", flexDirection: "column", gap: "24px" }}>
            {v.is.learn ? (
              <>
                <div className="card col" style={{ gap: "20px", borderWidth: "2px", borderRadius: "var(--r-xl)", padding: "32px", alignItems: "center", textAlign: "center" }}>
                  <div className="row" style={{ gap: "24px", justifyContent: "center" }}>
                    <div className="col" style={{ alignItems: "center", gap: "8px" }}>
                      <span style={{ width: "120px", height: "120px", borderRadius: "28px", background: "#DCEEFC", display: "grid", placeItems: "center" }}>
                        <svg viewBox="0 0 64 64" width="64" aria-hidden="true">
                          <path d="M24 8h16l-2 8 6 6v32a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4V22l6-6z" fill="#4CA7E8"></path>
                          <path d="M20 34h24" stroke="#fff" strokeWidth="3"></path>
                        </svg>
                      </span>
                      <strong>
                        Need
                      </strong>
                    </div>
                    <div className="col" style={{ alignItems: "center", gap: "8px" }}>
                      <span style={{ width: "120px", height: "120px", borderRadius: "28px", background: "#FFE7D7", display: "grid", placeItems: "center" }}>
                        <svg viewBox="0 0 64 64" width="64" aria-hidden="true">
                          <rect x="10" y="30" width="44" height="14" rx="6" fill="#F08A4B"></rect>
                          <path d="M18 30l6-10h16l6 10" fill="#F08A4B"></path>
                          <circle cx="20" cy="46" r="6" fill="#22192E"></circle>
                          <circle cx="44" cy="46" r="6" fill="#22192E"></circle>
                        </svg>
                      </span>
                      <strong>
                        Want
                      </strong>
                    </div>
                  </div>
                  <h1 className="t-h2">
                    A need is something you must have.
                  </h1>
                  <p style={{ fontSize: "20px", maxWidth: "520px" }}>
                    Like water, food or a warm coat. A want is nice to have, like a toy car.
                  </p>
                </div>
                <div className="row" style={{ gap: "12px", justifyContent: "center" }}>
                  <button className="btn btn-primary" style={{ minWidth: "220px" }} onClick={v.go.quiz}>
                    Next
                  </button>
                </div>
              </>
            ) : null}
            {v.is.quiz ? (
              <>
                <div className="card col" style={{ gap: "18px", borderWidth: "2px", borderRadius: "var(--r-xl)", padding: "32px" }}>
                  <span className="t-sm t-3">
                    Quiz · question 3 of 3
                  </span>
                  <h1 className="t-h2">
                    Mia has 2 beans. Which should she buy first?
                  </h1>
                  <div className="col" style={{ gap: "12px" }} role="radiogroup" aria-label="Answers">
                    {(v.answers ?? []).map((a, i0) => (
                      <Fragment key={i0}>
                        <button type="button" role="radio" aria-checked={a.checked} onClick={a.pick} className="btn" style={{ justifyContent: "space-between", minHeight: "64px", borderRadius: "20px", fontSize: "18px", background: a.bg, color: "var(--text)", border: `2px solid ${a.border}` }}>
                          {a.text}
                          {a.chosen ? (
                            <>
                              <span className="row" style={{ gap: "6px", color: a.markColor, fontSize: "16px" }}>
                                <span className={`ic ${a.icon}`} aria-hidden="true"></span>
                                {a.mark}
                              </span>
                            </>
                          ) : null}
                        </button>
                      </Fragment>
                    ))}
                  </div>
                  {v.answered ? (
                    <>
                      <p className={`banner ${v.fb.cls}`} style={{ fontSize: "16px" }}>
                        <span className={`ic ${v.fb.icon}`} aria-hidden="true"></span>
                        {v.fb.text}
                      </p>
                    </>
                  ) : null}
                </div>
                <div className="row" style={{ gap: "12px", justifyContent: "center" }}>
                  <button className="btn btn-primary" style={{ minWidth: "220px" }} onClick={v.go.reward}>
                    Finish lesson
                  </button>
                </div>
              </>
            ) : null}
            {v.is.reward ? (
              <>
                <div className="card col" style={{ gap: "18px", borderRadius: "var(--r-xl)", padding: "40px 32px", alignItems: "center", textAlign: "center", background: "var(--pos-soft)", borderColor: "transparent" }}>
                  <span className="avatar xl av-grape">
                    <svg viewBox="0 -4 64 68" aria-hidden="true">
                      <path d="M33 9q2-7 7-8" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round"></path>
                      <circle cx="41" cy="1" r="3" fill="currentColor"></circle>
                      <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                      <circle cx="24" cy="31" r="3.2" fill="#1C1A2B"></circle>
                      <circle cx="40" cy="31" r="3.2" fill="#1C1A2B"></circle>
                      <path d="M25 39q7 8 14 0" stroke="#1C1A2B" strokeWidth="2.6" fill="#1C1A2B" strokeLinecap="round"></path>
                    </svg>
                  </span>
                  <h1 className="t-h1">
                    Lesson done!
                  </h1>
                  <p style={{ fontSize: "20px" }}>
                    You learned the difference between needs and wants.
                  </p>
                  <div className="row" style={{ gap: "18px", alignItems: "center", justifyContent: "center", flexWrap: "wrap" }}>
                    <span className="amt lg" style={{ color: "var(--text-3)" }}>
                      4.00
                    </span>
                    <span className="ic i-arrow lg" aria-hidden="true" style={{ color: "var(--pos)" }}></span>
                    <span className="amt xl" style={{ color: "var(--pos)" }}>
                      4.50
                      <span className="cur">
                        CCD
                      </span>
                    </span>
                  </div>
                  <span className="pill pill-active" style={{ height: "36px", fontSize: "16px" }}>
                    <span className="ic i-gift" aria-hidden="true"></span>
                    +0.50 reward in your jar
                  </span>
                  <span className="testnet">
                    Testnet
                  </span>
                </div>
                <div className="row wrap" style={{ gap: "12px", justifyContent: "center" }}>
                  <Link className="btn btn-primary" href="/kid" style={{ minWidth: "220px" }}>
                    See my jar
                  </Link>
                  <Link className="btn btn-secondary" href="/kid">
                    More lessons
                  </Link>
                </div>
              </>
            ) : null}
          </div>
        </main>
      </div>
    </>
  );
}
