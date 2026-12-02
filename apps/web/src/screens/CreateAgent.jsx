'use client';
// GENERATED from design/CreateAgent.dc.html. Remove this line once you edit the file by hand, so a re-import leaves it alone.
import Link from 'next/link';
import { Fragment } from 'react';
import { DCLogic, useDC } from '@/lib/dc';

class Logic extends DCLogic {
  renderVals() {
    const order = ['child','age','limit','review','progress','done'];
    const labels = ['Child','Age band','Money rules','Review','Sign','Badge'];
    const step = (this.state && this.state.step) || this.props.step || 'child';
    const i = order.indexOf(step);
    const set = (s) => () => this.setState({ step: s });
    const is = {}; order.forEach((s) => { is[s] = s === step; });
    const go = {}; order.forEach((s) => { go[s] = set(s); });
    const picked = (this.state && this.state.av) ?? 1;
    const avs = ['grape','tangerine','mint','cherry','honey','sky'].map((c, k) => ({ cls: 'av-' + c, label: c + ' bean', on: k === picked ? 'true' : 'false', pick: () => this.setState({ av: k }) }));
    const nextLabels = { child: 'Continue', age: 'Continue', limit: 'Review', review: 'Sign in wallet', progress: 'Waiting…', done: 'Go to Bean' };
    return {
      theme: this.props.theme ?? 'light', is, go, avs,
      stepNo: Math.min(i + 1, 6),
      rail: labels.map((label, k) => ({ label, n: k < i ? '✓' : String(k + 1), cls: k < i ? 'done' : (k === i ? 'on' : '') })),
      showBack: i > 0 && i < 4,
      back: set(order[Math.max(0, i - 1)]),
      next: set(order[Math.min(order.length - 1, i + 1)]),
      nextLabel: nextLabels[step]
    };
  }
}

export default function CreateAgent(props) {
  const v = useDC(Logic, props);
  return (
    <>
      <div className="jb" data-theme={v.theme} style={{ width: "100%" }}>
        <header style={{ display: "flex", alignItems: "center", gap: "16px", padding: "14px clamp(16px, 4vw, 40px)", borderBottom: "1px solid var(--border)", background: "var(--surface)", flexWrap: "wrap" }}>
          <Link className="btn btn-ghost btn-icon" href="/parent" aria-label="Close and go back to Family">
            <span className="ic i-x" aria-hidden="true"></span>
          </Link>
          <strong>
            New agent
          </strong>
          <ol className="hsteps hide-narrow" style={{ marginLeft: "auto" }}>
            {(v.rail ?? []).map((s, i0) => (
              <Fragment key={i0}>
                <li className={s.cls}>
                  <span className="n">
                    {s.n}
                  </span>
                  {s.label}
                </li>
              </Fragment>
            ))}
          </ol>
          <span className="testnet" style={{ marginLeft: "auto" }}>
            Testnet
          </span>
        </header>
        <main style={{ maxWidth: "1120px", margin: "0 auto", padding: "clamp(24px, 4vw, 56px) clamp(16px, 4vw, 40px)", display: "flex", flexWrap: "wrap", gap: "32px", alignItems: "flex-start" }}>
          <section className="card pad-lg col" style={{ flex: "999 1 520px", minWidth: "0", gap: "24px" }}>
            <span className="t-label">
              {"Step "}
              {v.stepNo}
              {" of 6"}
            </span>
            {v.is.child ? (
              <>
                <div className="col" style={{ gap: "20px" }}>
                  <h1 className="t-h2">
                    Who is this agent for?
                  </h1>
                  <div className="field">
                    <label htmlFor="w-name">
                      Child’s first name
                    </label>
                    <input id="w-name" className="input" defaultValue="Maya" />
                    <span className="hint">
                      First name only — no surname, photo or birthdate is ever stored.
                    </span>
                  </div>
                  <div className="field">
                    <span className="lbl">
                      Pick a bean
                    </span>
                    <div className="avatar-pick" role="group" aria-label="Pick a bean">
                      {(v.avs ?? []).map((a, i0) => (
                        <Fragment key={i0}>
                          <button type="button" aria-pressed={a.on} aria-label={a.label} onClick={a.pick}>
                            <span className={`avatar lg ${a.cls}`}>
                              <svg viewBox="0 0 64 64" aria-hidden="true">
                                <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                                <circle cx="26" cy="32" r="3.2" fill="#1C1A2B"></circle>
                                <circle cx="40" cy="32" r="3.2" fill="#1C1A2B"></circle>
                                <path d="M28 41q5 4 10 0" stroke="#1C1A2B" strokeWidth="2.6" fill="none" strokeLinecap="round"></path>
                              </svg>
                            </span>
                          </button>
                        </Fragment>
                      ))}
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="w-agent">
                      Agent’s name
                    </label>
                    <input id="w-agent" className="input" defaultValue="Bean" />
                    <span className="hint">
                      Maya can rename it later.
                    </span>
                  </div>
                </div>
              </>
            ) : null}
            {v.is.age ? (
              <>
                <div className="col" style={{ gap: "20px" }}>
                  <h1 className="t-h2">
                    Which age band?
                  </h1>
                  <p className="t-2">
                    Shops see only the band, never an age or birthdate. It decides which items Bean may buy and how lessons are pitched.
                  </p>
                  <div className="col" style={{ gap: "10px" }} role="radiogroup" aria-label="Age band">
                    <label className="card flat row" style={{ gap: "14px", cursor: "pointer" }}>
                      <span className="checkbox">
                        <span className="box" style={{ borderRadius: "50%" }}></span>
                      </span>
                      <div className="grow">
                        <strong>
                          6–7
                        </strong>
                        <div className="t-sm t-3">
                          Picture-first lessons, family shop only by default
                        </div>
                      </div>
                    </label>
                    <label className="card flat row" style={{ gap: "14px", cursor: "pointer", borderColor: "var(--brand)", boxShadow: "0 0 0 1px var(--brand)" }}>
                      <span className="checkbox on">
                        <span className="box" style={{ borderRadius: "50%" }}>
                          <span className="ic i-check sm" aria-hidden="true"></span>
                        </span>
                      </span>
                      <div className="grow">
                        <strong>
                          8–12
                        </strong>
                        <div className="t-sm t-3">
                          Short reading, partner shops allowed for 6+ and 8+ items
                        </div>
                      </div>
                    </label>
                    <label className="card flat row" style={{ gap: "14px", cursor: "pointer" }}>
                      <span className="checkbox">
                        <span className="box" style={{ borderRadius: "50%" }}></span>
                      </span>
                      <div className="grow">
                        <strong>
                          13–15
                        </strong>
                        <div className="t-sm t-3">
                          Adds 13+ items, budgeting and comparison lessons
                        </div>
                      </div>
                    </label>
                  </div>
                </div>
              </>
            ) : null}
            {v.is.limit ? (
              <>
                <div className="col" style={{ gap: "20px" }}>
                  <h1 className="t-h2">
                    Money rules
                  </h1>
                  <div className="field">
                    <label htmlFor="w-limit">
                      Limit per purchase
                    </label>
                    <div className="input-group">
                      <input id="w-limit" defaultValue="2.00" />
                      <span className="unit">
                        CCD
                      </span>
                    </div>
                    <span className="hint">
                      Anything above this is refused at the shop. Maya can ask you to approve once (coming later).
                    </span>
                  </div>
                  <div className="field">
                    <label htmlFor="w-allow">
                      Weekly allowance
                    </label>
                    <div className="input-group">
                      <input id="w-allow" defaultValue="5.00" />
                      <span className="unit">
                        CCD
                      </span>
                    </div>
                    <span className="hint">
                      Paid every Monday at 08:00 from the family treasury.
                    </span>
                  </div>
                  <div className="field">
                    <span className="lbl">
                      Start as
                    </span>
                    <div className="seg" role="group" aria-label="Start state">
                      <button type="button" aria-pressed="true">
                        Active
                      </button>
                      <button type="button" aria-pressed="false">
                        Paused
                      </button>
                    </div>
                  </div>
                </div>
              </>
            ) : null}
            {v.is.review ? (
              <>
                <div className="col" style={{ gap: "18px" }}>
                  <h1 className="t-h2">
                    Check and sign
                  </h1>
                  <p className="t-2">
                    These rules go on a public chain. Only the band and limits are public — not Maya’s name.
                  </p>
                  <div className="card flat" style={{ padding: "4px 18px" }}>
                    <div className="rule">
                      <div>
                        <div className="name">
                          Child
                        </div>
                        <div className="desc">
                          Private — stays in JellyBean
                        </div>
                      </div>
                      <span className="val row" style={{ gap: "8px" }}>
                        <span className="avatar sm av-tangerine">
                          <svg viewBox="0 0 64 64" aria-hidden="true">
                            <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                          </svg>
                        </span>
                        Maya
                      </span>
                      <button className="btn btn-ghost btn-sm" onClick={v.go.child}>
                        Edit
                      </button>
                    </div>
                    <div className="rule">
                      <div>
                        <div className="name">
                          Age band
                        </div>
                        <div className="desc">
                          Public
                        </div>
                      </div>
                      <span className="val">
                        8–12
                      </span>
                      <button className="btn btn-ghost btn-sm" onClick={v.go.age}>
                        Edit
                      </button>
                    </div>
                    <div className="rule">
                      <div>
                        <div className="name">
                          Limit per purchase
                        </div>
                        <div className="desc">
                          Public
                        </div>
                      </div>
                      <span className="val">
                        2.00 CCD
                      </span>
                      <button className="btn btn-ghost btn-sm" onClick={v.go.limit}>
                        Edit
                      </button>
                    </div>
                    <div className="rule">
                      <div>
                        <div className="name">
                          Weekly allowance
                        </div>
                        <div className="desc">
                          Private
                        </div>
                      </div>
                      <span className="val">
                        5.00 CCD
                      </span>
                      <button className="btn btn-ghost btn-sm" onClick={v.go.limit}>
                        Edit
                      </button>
                    </div>
                    <div className="rule">
                      <div>
                        <div className="name">
                          Status
                        </div>
                        <div className="desc">
                          Public
                        </div>
                      </div>
                      <span className="pill pill-active">
                        <span className="ic i-check" aria-hidden="true"></span>
                        Active
                      </span>
                      <span></span>
                    </div>
                  </div>
                  <dl className="sig-preview" style={{ margin: "0" }}>
                    <dt>
                      You’ll sign
                    </dt>
                    <dd>
                      Create agent + set rules
                    </dd>
                    <dt>
                      From
                    </dt>
                    <dd className="t-mono">
                      4Gm2…x8Rt
                    </dd>
                    <dt>
                      Network fee
                    </dt>
                    <dd>
                      ≈ 0.006 CCD
                    </dd>
                  </dl>
                </div>
              </>
            ) : null}
            {v.is.progress ? (
              <>
                <div className="col" style={{ gap: "20px" }}>
                  <h1 className="t-h2">
                    Setting up Bean
                  </h1>
                  <p className="t-2">
                    You can leave this page — we’ll notify you when it’s done.
                  </p>
                  <ol className="steps">
                    <li className="done">
                      <span className="dot">
                        <span className="ic i-check sm" aria-hidden="true"></span>
                      </span>
                      <div>
                        <div className="t">
                          Signed in your wallet
                        </div>
                        <div className="s">
                          16:21:40
                        </div>
                      </div>
                    </li>
                    <li className="done">
                      <span className="dot">
                        <span className="ic i-check sm" aria-hidden="true"></span>
                      </span>
                      <div>
                        <div className="t">
                          Agent wallet created
                        </div>
                        <div className="s">
                          <a className="xlink" href="#">
                            {"3Fy7…uP2k "}
                            <span className="ic i-external" aria-hidden="true"></span>
                          </a>
                        </div>
                      </div>
                    </li>
                    <li className="current">
                      <span className="dot">
                        3
                      </span>
                      <div>
                        <div className="t">
                          Writing rules on Concordium
                        </div>
                        <div className="s">
                          Pending · usually under 10 seconds
                        </div>
                      </div>
                    </li>
                    <li>
                      <span className="dot">
                        4
                      </span>
                      <div>
                        <div className="t">
                          Issuing badge
                        </div>
                      </div>
                    </li>
                    <li>
                      <span className="dot">
                        5
                      </span>
                      <div>
                        <div className="t">
                          Linking Ethereum address
                        </div>
                        <div className="s">
                          Same identity, same rules
                        </div>
                      </div>
                    </li>
                  </ol>
                  <div className="banner neg">
                    <span className="ic i-alert" aria-hidden="true"></span>
                    <div className="grow">
                      <strong>
                        If a step fails:
                      </strong>
                      {" we stop, nothing is half-created, and you can retry from that step."}
                    </div>
                  </div>
                </div>
              </>
            ) : null}
            {v.is.done ? (
              <>
                <div className="col" style={{ gap: "18px", alignItems: "center", textAlign: "center" }}>
                  <span className="pill pill-active">
                    <span className="ic i-check" aria-hidden="true"></span>
                    Bean is live
                  </span>
                  <h1 className="t-h2">
                    Meet Bean, Maya’s money agent
                  </h1>
                  <div className="badge-big" style={{ width: "100%", maxWidth: "360px" }}>
                    <div className="row" style={{ gap: "10px" }}>
                      <span className="avatar av-grape">
                        <svg viewBox="0 0 64 64" aria-hidden="true">
                          <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                          <circle cx="26" cy="32" r="3.2" fill="#1C1A2B"></circle>
                          <circle cx="40" cy="32" r="3.2" fill="#1C1A2B"></circle>
                          <path d="M28 41q5 4 10 0" stroke="#1C1A2B" strokeWidth="2.6" fill="none" strokeLinecap="round"></path>
                        </svg>
                      </span>
                      <div className="col" style={{ gap: "2px", textAlign: "left" }}>
                        <strong>
                          Agent #1628
                        </strong>
                        <span className="t-xs t-3">
                          8–12 · 2.00 CCD limit · verified adult
                        </span>
                      </div>
                    </div>
                    <img src="/qr-sample.svg" alt="QR code for badge JyP9Vd7z2nNJMgAatVwM3" style={{ width: "160px", height: "160px", borderRadius: "10px" }} />
                    <span className="hash">
                      {"JyP9Vd7z2nNJMgAatVwM3 "}
                      <span className="ic i-copy" aria-hidden="true"></span>
                    </span>
                    <div className="row" style={{ gap: "6px" }}>
                      <span className="chain chain-ccd">
                        <span className="glyph" aria-hidden="true"></span>
                        Concordium
                      </span>
                      <span className="chain chain-eth">
                        <span className="glyph" aria-hidden="true"></span>
                        Ethereum
                      </span>
                    </div>
                  </div>
                  <p className="t-sm t-2">
                    Next: open JellyBean on Maya’s tablet and sign her in with this code.
                  </p>
                </div>
              </>
            ) : null}
            <div className="row between" style={{ borderTop: "1px solid var(--border)", paddingTop: "20px" }}>
              {v.showBack ? (
                <>
                  <button className="btn btn-ghost" onClick={v.back}>
                    Back
                  </button>
                </>
              ) : null}
              <span></span>
              <button className="btn btn-primary" onClick={v.next}>
                {v.is.review ? (
                  <>
                    <span className="ic i-wallet" aria-hidden="true"></span>
                  </>
                ) : null}
                {v.nextLabel}
              </button>
            </div>
          </section>
          <aside className="card col hide-narrow" style={{ flex: "1 1 300px", gap: "14px", background: "var(--surface-2)", borderColor: "transparent", boxShadow: "none" }}>
            <span className="t-label">
              What shops will see
            </span>
            <div className="card col" style={{ gap: "10px" }}>
              <div className="row between">
                <span className="badge-chip">
                  <span className="ic i-shield sm" aria-hidden="true"></span>
                  Agent #1628
                </span>
                <span className="pill pill-active">
                  <span className="ic i-check" aria-hidden="true"></span>
                  Active
                </span>
              </div>
              <div className="row between t-sm">
                <span className="t-2">
                  Verified adult
                </span>
                <strong>
                  Yes
                </strong>
              </div>
              <div className="row between t-sm">
                <span className="t-2">
                  Age band
                </span>
                <strong>
                  8–12
                </strong>
              </div>
              <div className="row between t-sm">
                <span className="t-2">
                  Limit
                </span>
                <strong>
                  2.00 CCD
                </strong>
              </div>
            </div>
            <p className="t-xs t-3">
              Not shown anywhere public: Maya’s name, bean, balance, allowance or activity.
            </p>
          </aside>
        </main>
      </div>
    </>
  );
}
