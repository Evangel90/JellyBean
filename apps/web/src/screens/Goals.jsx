'use client';
// GENERATED from design/Goals.dc.html. Remove this line once you edit the file by hand, so a re-import leaves it alone.
import Link from 'next/link';
import { Fragment } from 'react';
import { DCLogic, useDC } from '@/lib/dc';

class Logic extends DCLogic {
  renderVals() {
    const members = [
      { name: 'Robin', amt: '8.00', pct: '57%', av: '', bean: false, initial: 'R' },
      { name: 'Maya', amt: '4.00', pct: '29%', av: 'av-tangerine', bean: true, initial: '' },
      { name: 'Leo', amt: '2.00', pct: '14%', av: 'av-sky', bean: true, initial: '' }
    ];
    return { theme: this.props.theme ?? 'light', members };
  }
}

export default function Goals(props) {
  const v = useDC(Logic, props);
  return (
    <>
      <div className="jb" data-theme={v.theme} style={{ width: "100%" }}>
        <div className="shell">
          <aside className="side" aria-label="Main">
            <Link className="logo" href="/parent" style={{ padding: "4px 12px 20px" }}>
              <span className="avatar av-grape" style={{ width: "32px", height: "32px" }}>
                <svg viewBox="0 0 64 64" aria-hidden="true">
                  <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                  <circle cx="26" cy="32" r="3.2" fill="#1C1A2B"></circle>
                  <circle cx="40" cy="32" r="3.2" fill="#1C1A2B"></circle>
                  <path d="M28 41q5 4 10 0" stroke="#1C1A2B" strokeWidth="2.6" fill="none" strokeLinecap="round"></path>
                </svg>
              </span>
              JellyBean
            </Link>
            <Link className="nav" href="/parent">
              <span className="ic i-home" aria-hidden="true"></span>
              Family
            </Link>
            <Link className="nav" href="/parent/timeline">
              <span className="ic i-clock" aria-hidden="true"></span>
              Timeline
            </Link>
            <Link className="nav" href="/parent/treasury">
              <span className="ic i-wallet" aria-hidden="true"></span>
              Treasury
            </Link>
            <Link className="nav" href="/parent/goals" aria-current="page">
              <span className="ic i-target" aria-hidden="true"></span>
              Goals
            </Link>
            <Link className="nav" href="/parent/shop">
              <span className="ic i-store" aria-hidden="true"></span>
              Family shop
            </Link>
            <Link className="nav" href="/parent/lessons">
              <span className="ic i-book" aria-hidden="true"></span>
              Lessons
            </Link>
            <Link className="nav" href="/parent/settings">
              <span className="ic i-settings" aria-hidden="true"></span>
              Settings
            </Link>
          </aside>
          <div className="main">
            <header className="mbar">
              <strong>
                Shared goals
              </strong>
              <span className="testnet" style={{ marginLeft: "auto" }}>
                Testnet
              </span>
            </header>
            <header className="topbar">
              <span className="t-sm" style={{ fontWeight: "600" }}>
                Shared goals
              </span>
              <span className="testnet" style={{ marginLeft: "auto" }}>
                Testnet
              </span>
            </header>
            <main className="page">
              <div className="section-head">
                <div className="col" style={{ gap: "4px" }}>
                  <h1 className="t-h2">
                    Shared goals
                  </h1>
                  <p className="t-2">
                    Save together. Money in a goal is locked until you pay it out or cancel.
                  </p>
                </div>
                <button className="btn btn-primary">
                  <span className="ic i-plus" aria-hidden="true"></span>
                  New goal
                </button>
              </div>
              <div className="split">
                <div className="col" style={{ gap: "20px", minWidth: "0" }}>
                  <article className="card" style={{ padding: "0", overflow: "hidden" }}>
                    <div style={{ display: "flex", flexWrap: "wrap" }}>
                      <div style={{ flex: "1 1 220px", minHeight: "200px", background: "#DCF2E6", display: "grid", placeItems: "center" }}>
                        <svg viewBox="0 0 160 120" width="180" aria-hidden="true">
                          <circle cx="122" cy="30" r="14" fill="#F2B84B"></circle>
                          <path d="M0 104 Q40 70 80 96 T160 90 V120 H0z" fill="#3DBE8B"></path>
                          <path d="M30 96 v-40 M24 60 q6-14 12 0 M30 56 q-10-6-14 4 M30 56 q10-6 14 4" stroke="#12704F" strokeWidth="4" fill="none" strokeLinecap="round"></path>
                          <ellipse cx="96" cy="82" rx="22" ry="14" fill="#7B5CF0"></ellipse>
                          <circle cx="116" cy="72" r="9" fill="#7B5CF0"></circle>
                          <circle cx="119" cy="70" r="2" fill="#1C1A2B"></circle>
                          <path d="M84 94 v10 M104 94 v10" stroke="#7B5CF0" strokeWidth="6" strokeLinecap="round"></path>
                        </svg>
                      </div>
                      <div className="col" style={{ flex: "2 1 320px", gap: "14px", padding: "24px", minWidth: "0" }}>
                        <div className="row between wrap">
                          <h2 className="t-h3">
                            Family trip to the zoo
                          </h2>
                          <span className="pill pill-active">
                            <span className="ic i-check" aria-hidden="true"></span>
                            Open
                          </span>
                        </div>
                        <div className="row wrap" style={{ gap: "10px", alignItems: "baseline" }}>
                          <span className="amt lg">
                            14.00
                            <span className="cur">
                              CCD
                            </span>
                          </span>
                          <span className="t-2">
                            of 40.00 CCD
                          </span>
                          <span className="testnet">
                            Testnet
                          </span>
                        </div>
                        <div className="progress lg" role="progressbar" aria-label="Family trip to the zoo progress" aria-valuenow="35" aria-valuemin="0" aria-valuemax="100">
                          <span style={{ width: "35%" }}></span>
                        </div>
                        <span className="t-sm t-3">
                          35% · 26.00 CCD to go · who can add: everyone
                        </span>
                        <div className="row wrap" style={{ gap: "8px" }}>
                          <button className="btn btn-secondary btn-sm">
                            <span className="ic i-plus sm" aria-hidden="true"></span>
                            Add money
                          </button>
                          <button className="btn btn-secondary btn-sm" disabled title="Available when the target is reached">
                            Pay out
                          </button>
                          <button className="btn btn-ghost btn-sm" style={{ color: "var(--neg)" }}>
                            Cancel goal…
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                  <section className="card col" style={{ gap: "14px" }}>
                    <h2 className="t-h4">
                      Contributions
                    </h2>
                    {(v.members ?? []).map((m, i0) => (
                      <Fragment key={i0}>
                        <div className="row" style={{ gap: "12px" }}>
                          <span className={`avatar ${m.av}`} style={{ fontWeight: "700" }}>
                            {m.bean ? (
                              <>
                                <svg viewBox="0 0 64 64" aria-hidden="true">
                                  <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                                  <circle cx="26" cy="32" r="3.2" fill="#1C1A2B"></circle>
                                  <circle cx="40" cy="32" r="3.2" fill="#1C1A2B"></circle>
                                  <path d="M28 41q5 4 10 0" stroke="#1C1A2B" strokeWidth="2.6" fill="none" strokeLinecap="round"></path>
                                </svg>
                              </>
                            ) : null}
                            {m.initial}
                          </span>
                          <div className="grow col" style={{ gap: "6px" }}>
                            <div className="row between">
                              <strong className="t-sm">
                                {m.name}
                              </strong>
                              <span className="amt t-sm">
                                {m.amt}
                                <span className="cur">
                                  CCD
                                </span>
                              </span>
                            </div>
                            <div className="progress" style={{ height: "8px" }} aria-hidden="true">
                              <span style={{ width: m.pct, background: "var(--brand)" }}></span>
                            </div>
                          </div>
                        </div>
                      </Fragment>
                    ))}
                    <a className="xlink" href="#" style={{ alignSelf: "flex-start" }}>
                      {"goal contract 8Kd1…2wQn "}
                      <span className="ic i-external" aria-hidden="true"></span>
                    </a>
                  </section>
                  <section className="card col" style={{ gap: "10px" }}>
                    <h2 className="t-label">
                      Finished
                    </h2>
                    <div className="row between">
                      <div className="row">
                        <span className="tl-ico in">
                          <span className="ic i-check" aria-hidden="true"></span>
                        </span>
                        <div>
                          <strong className="t-sm">
                            Board game night
                          </strong>
                          <div className="t-xs t-3">
                            Paid out 12 Oct · 15.00 CCD
                          </div>
                        </div>
                      </div>
                      <a className="xlink" href="#">
                        {"c09e…11f2 "}
                        <span className="ic i-external" aria-hidden="true"></span>
                      </a>
                    </div>
                  </section>
                </div>
                <aside className="card col" style={{ gap: "16px" }} aria-label="Create a goal">
                  <h2 className="t-h4">
                    Create a goal
                  </h2>
                  <div className="field">
                    <label htmlFor="g-name">
                      Name
                    </label>
                    <input id="g-name" className="input" defaultValue="New bikes" />
                  </div>
                  <div className="field">
                    <span className="lbl">
                      Picture
                    </span>
                    <div className="row wrap" style={{ gap: "8px" }}>
                      <button className="btn btn-icon" aria-pressed="true" aria-label="Wheels picture" style={{ background: "var(--brand-soft)", color: "var(--brand-ink)", border: "2px solid var(--brand)" }}>
                        <span className="ic i-target" aria-hidden="true"></span>
                      </button>
                      <button className="btn btn-secondary btn-icon" aria-label="Gift picture">
                        <span className="ic i-gift" aria-hidden="true"></span>
                      </button>
                      <button className="btn btn-secondary btn-icon" aria-label="Home picture">
                        <span className="ic i-home" aria-hidden="true"></span>
                      </button>
                      <button className="btn btn-secondary btn-icon" aria-label="Book picture">
                        <span className="ic i-book" aria-hidden="true"></span>
                      </button>
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="g-target">
                      Target
                    </label>
                    <div className="input-group">
                      <input id="g-target" defaultValue="120.00" />
                      <span className="unit">
                        CCD
                      </span>
                    </div>
                  </div>
                  <div className="field">
                    <span className="lbl">
                      Who can add
                    </span>
                    <label className="checkbox on">
                      <span className="box">
                        <span className="ic i-check sm" aria-hidden="true"></span>
                      </span>
                      Maya
                    </label>
                    <label className="checkbox on">
                      <span className="box">
                        <span className="ic i-check sm" aria-hidden="true"></span>
                      </span>
                      Leo
                    </label>
                    <label className="checkbox on">
                      <span className="box">
                        <span className="ic i-check sm" aria-hidden="true"></span>
                      </span>
                      Robin (you)
                    </label>
                    <label className="checkbox">
                      <span className="box"></span>
                      Sam (co-guardian, invited)
                    </label>
                  </div>
                  <button className="btn btn-primary">
                    <span className="ic i-wallet" aria-hidden="true"></span>
                    Create · sign in wallet
                  </button>
                  <hr className="divider" />
                  <span className="t-label">
                    Empty state
                  </span>
                  <div className="well col" style={{ alignItems: "center", textAlign: "center", gap: "6px" }}>
                    <span className="ic i-target lg" aria-hidden="true" style={{ color: "var(--text-3)" }}></span>
                    <strong className="t-sm">
                      No goals yet
                    </strong>
                    <span className="t-xs t-3">
                      A shared goal is the easiest way to show saving works.
                    </span>
                  </div>
                </aside>
              </div>
            </main>
            <nav className="tabbar" aria-label="Main">
              <Link href="/parent">
                <span className="ic i-home" aria-hidden="true"></span>
                Family
              </Link>
              <Link href="/parent/timeline">
                <span className="ic i-clock" aria-hidden="true"></span>
                Timeline
              </Link>
              <Link href="/parent/treasury">
                <span className="ic i-wallet" aria-hidden="true"></span>
                Treasury
              </Link>
              <Link href="/parent/goals" aria-current="page">
                <span className="ic i-target" aria-hidden="true"></span>
                Goals
              </Link>
              <Link href="/parent/settings">
                <span className="ic i-settings" aria-hidden="true"></span>
                More
              </Link>
            </nav>
          </div>
        </div>
      </div>
    </>
  );
}
