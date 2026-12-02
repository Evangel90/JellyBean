'use client';
// GENERATED from design/FamilyHome.dc.html. Remove this line once you edit the file by hand, so a re-import leaves it alone.
import Link from 'next/link';
import { DCLogic, useDC } from '@/lib/dc';

class Logic extends DCLogic {
  renderVals() { return { theme: this.props.theme ?? 'light' }; }
}

export default function FamilyHome(props) {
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
            <Link className="nav" href="/parent" aria-current="page">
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
            <Link className="nav" href="/parent/goals">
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
            <div className="well col" style={{ marginTop: "24px", gap: "8px" }}>
              <span className="pill pill-verified" style={{ alignSelf: "flex-start" }}>
                <span className="ic i-shield" aria-hidden="true"></span>
                Verified adult
              </span>
              <span className="t-sm" style={{ fontWeight: "600" }}>
                Robin
              </span>
              <span className="hash">
                {"4Gm2…x8Rt "}
                <span className="ic i-copy" aria-hidden="true"></span>
              </span>
              <span className="testnet" style={{ alignSelf: "flex-start" }}>
                Testnet
              </span>
            </div>
          </aside>
          <div className="main">
            <header className="mbar">
              <span className="logo" style={{ fontSize: "18px" }}>
                JellyBean
              </span>
              <span className="testnet">
                Testnet
              </span>
              <button className="btn btn-ghost btn-icon" aria-label="Notifications, 2 new" style={{ marginLeft: "auto" }}>
                <span className="ic i-bell" aria-hidden="true"></span>
              </button>
              <span className="avatar sm" style={{ "--av-bg": "var(--surface-3)", color: "var(--text)", fontWeight: "700", fontSize: "13px" }}>
                R
              </span>
            </header>
            <header className="topbar">
              <span className="t-sm t-3">
                Wednesday 2 December
              </span>
              <div className="row" style={{ marginLeft: "auto", gap: "8px" }}>
                <span className="testnet">
                  Testnet
                </span>
                <button className="btn btn-ghost btn-icon" aria-label="Notifications, 2 new">
                  <span className="ic i-bell" aria-hidden="true"></span>
                </button>
                <span className="avatar sm" style={{ "--av-bg": "var(--surface-3)", color: "var(--text)", fontWeight: "700", fontSize: "13px" }}>
                  R
                </span>
              </div>
            </header>
            <main className="page">
              <div className="section-head">
                <div className="col" style={{ gap: "4px" }}>
                  <h1 className="t-h2">
                    Good afternoon, Robin
                  </h1>
                  <p className="t-2">
                    Two agents · one shared goal · treasury funded until 16 Dec
                  </p>
                </div>
                <div className="row wrap">
                  <Link className="btn btn-secondary" href="/parent/treasury">
                    <span className="ic i-plus" aria-hidden="true"></span>
                    Fund treasury
                  </Link>
                  <Link className="btn btn-primary" href="/parent/agents/new">
                    <span className="ic i-plus" aria-hidden="true"></span>
                    Add a child
                  </Link>
                </div>
              </div>
              <div className="banner neg" role="status">
                <span className="ic i-alert" aria-hidden="true"></span>
                <div className="grow">
                  <strong>
                    Bean refused 2 purchases today.
                  </strong>
                  {" Space game (age limit) and Game console (over the limit). Nothing was charged."}
                </div>
                <Link href="/parent/timeline" className="t-sm" style={{ fontWeight: "650", whiteSpace: "nowrap" }}>
                  Review
                </Link>
              </div>
              <div className="split">
                <div className="col" style={{ gap: "20px", minWidth: "0" }}>
                  <div className="g2">
                    <article className="card col" style={{ gap: "16px" }}>
                      <div className="row between">
                        <div className="row">
                          <span className="avatar lg av-tangerine">
                            <svg viewBox="0 0 64 64" aria-hidden="true">
                              <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                              <circle cx="26" cy="32" r="3.2" fill="#1C1A2B"></circle>
                              <circle cx="40" cy="32" r="3.2" fill="#1C1A2B"></circle>
                              <path d="M28 41q5 4 10 0" stroke="#1C1A2B" strokeWidth="2.6" fill="none" strokeLinecap="round"></path>
                            </svg>
                          </span>
                          <div>
                            <h2 className="t-h4">
                              Maya
                            </h2>
                            <span className="t-xs t-3">
                              Agent Bean · #1628 · 8–12
                            </span>
                          </div>
                        </div>
                        <span className="pill pill-active">
                          <span className="ic i-check" aria-hidden="true"></span>
                          Active
                        </span>
                      </div>
                      <div className="row between" style={{ alignItems: "flex-end" }}>
                        <div className="col" style={{ gap: "2px" }}>
                          <span className="t-label">
                            Balance
                          </span>
                          <span className="amt lg">
                            4.50
                            <span className="cur">
                              CCD
                            </span>
                          </span>
                        </div>
                        <div className="col" style={{ gap: "2px", alignItems: "flex-end" }}>
                          <span className="t-label">
                            Allowance
                          </span>
                          <span className="t-sm" style={{ fontWeight: "600" }}>
                            5.00 CCD / week
                          </span>
                          <span className="t-xs t-3">
                            Next Mon 7 Dec
                          </span>
                        </div>
                      </div>
                      <hr className="divider" />
                      <div className="row" style={{ gap: "10px" }}>
                        <span className="tl-ico no" style={{ width: "32px", height: "32px", borderRadius: "10px" }}>
                          <span className="ic i-x sm" aria-hidden="true"></span>
                        </span>
                        <div className="grow">
                          <div className="t-sm" style={{ fontWeight: "600" }}>
                            Refused · Game console
                          </div>
                          <div className="t-xs t-3">
                            Over the limit · 16:55
                          </div>
                        </div>
                        <Link className="btn btn-ghost btn-sm" href="/parent/agents/1628">
                          {"Open "}
                          <span className="ic i-chevron sm" aria-hidden="true"></span>
                        </Link>
                      </div>
                    </article>
                    <article className="card col" style={{ gap: "16px" }}>
                      <div className="row between">
                        <div className="row">
                          <span className="avatar lg av-sky">
                            <svg viewBox="0 0 64 64" aria-hidden="true">
                              <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                              <circle cx="26" cy="32" r="3.2" fill="#1C1A2B"></circle>
                              <circle cx="40" cy="32" r="3.2" fill="#1C1A2B"></circle>
                              <path d="M28 41q5 4 10 0" stroke="#1C1A2B" strokeWidth="2.6" fill="none" strokeLinecap="round"></path>
                            </svg>
                          </span>
                          <div>
                            <h2 className="t-h4">
                              Leo
                            </h2>
                            <span className="t-xs t-3">
                              Agent Pip · #1641 · 13–15
                            </span>
                          </div>
                        </div>
                        <span className="pill pill-paused">
                          <span className="ic i-pause" aria-hidden="true"></span>
                          Paused
                        </span>
                      </div>
                      <div className="row between" style={{ alignItems: "flex-end" }}>
                        <div className="col" style={{ gap: "2px" }}>
                          <span className="t-label">
                            Balance
                          </span>
                          <span className="amt lg">
                            7.20
                            <span className="cur">
                              CCD
                            </span>
                          </span>
                        </div>
                        <div className="col" style={{ gap: "2px", alignItems: "flex-end" }}>
                          <span className="t-label">
                            Allowance
                          </span>
                          <span className="t-sm" style={{ fontWeight: "600" }}>
                            6.00 CCD / week
                          </span>
                          <span className="t-xs t-3">
                            Held while paused
                          </span>
                        </div>
                      </div>
                      <hr className="divider" />
                      <div className="row" style={{ gap: "10px" }}>
                        <span className="tl-ico out" style={{ width: "32px", height: "32px", borderRadius: "10px" }}>
                          <span className="ic i-bag sm" aria-hidden="true"></span>
                        </span>
                        <div className="grow">
                          <div className="t-sm" style={{ fontWeight: "600" }}>
                            Bought · Comic pack
                          </div>
                          <div className="t-xs t-3">
                            {"Kite & Pebble · yesterday"}
                          </div>
                        </div>
                        <button className="btn btn-secondary btn-sm">
                          <span className="ic i-play sm" aria-hidden="true"></span>
                          Resume
                        </button>
                      </div>
                    </article>
                  </div>
                  <section className="card" style={{ padding: "8px 20px 4px" }}>
                    <div className="section-head" style={{ padding: "12px 4px 4px" }}>
                      <h2 className="t-h4">
                        Recent activity
                      </h2>
                      <Link href="/parent/timeline" className="t-sm" style={{ fontWeight: "600" }}>
                        See all
                      </Link>
                    </div>
                    <div className="tl">
                      <div className="tl-row">
                        <span className="tl-ico no">
                          <span className="ic i-x" aria-hidden="true"></span>
                        </span>
                        <span className="tl-what">
                          {"Refused · Game console "}
                          <span className="tl-reason">
                            — over the limit
                          </span>
                        </span>
                        <span className="tl-meta">
                          Maya · Bean · Family shop · 16:55
                        </span>
                        <span className="tl-right">
                          <span className="amt void">
                            50.00
                            <span className="cur">
                              CCD
                            </span>
                          </span>
                          <a className="xlink" href="#">
                            {"9a04…5c1d "}
                            <span className="ic i-external" aria-hidden="true"></span>
                          </a>
                        </span>
                      </div>
                      <div className="tl-row">
                        <span className="tl-ico no">
                          <span className="ic i-x" aria-hidden="true"></span>
                        </span>
                        <span className="tl-what">
                          {"Refused · Space game "}
                          <span className="tl-reason">
                            — age limit
                          </span>
                        </span>
                        <span className="tl-meta">
                          Maya · Bean · Family shop · 16:50
                        </span>
                        <span className="tl-right">
                          <span className="amt void">
                            1.50
                            <span className="cur">
                              CCD
                            </span>
                          </span>
                          <a className="xlink" href="#">
                            {"77d2…e0f4 "}
                            <span className="ic i-external" aria-hidden="true"></span>
                          </a>
                        </span>
                      </div>
                      <div className="tl-row">
                        <span className="tl-ico out">
                          <span className="ic i-bag" aria-hidden="true"></span>
                        </span>
                        <span className="tl-what">
                          Bought · Story book
                        </span>
                        <span className="tl-meta">
                          Maya · Bean · Family shop · 16:47
                        </span>
                        <span className="tl-right">
                          <span className="amt neg">
                            −1.00
                            <span className="cur">
                              CCD
                            </span>
                          </span>
                          <a className="xlink" href="#">
                            {"b81c…3e90 "}
                            <span className="ic i-external" aria-hidden="true"></span>
                          </a>
                        </span>
                      </div>
                      <div className="tl-row">
                        <span className="tl-ico in">
                          <span className="ic i-gift" aria-hidden="true"></span>
                        </span>
                        <span className="tl-what">
                          Lesson reward · Needs and wants
                        </span>
                        <span className="tl-meta">
                          Maya · Bean · 16:42
                        </span>
                        <span className="tl-right">
                          <span className="amt pos">
                            +0.50
                            <span className="cur">
                              CCD
                            </span>
                          </span>
                          <a className="xlink" href="#">
                            {"4c9e…01ab "}
                            <span className="ic i-external" aria-hidden="true"></span>
                          </a>
                        </span>
                      </div>
                      <div className="tl-row">
                        <span className="tl-ico goal">
                          <span className="ic i-target" aria-hidden="true"></span>
                        </span>
                        <span className="tl-what">
                          Added to goal · Family trip to the zoo
                        </span>
                        <span className="tl-meta">
                          Maya · Bean · 12:10
                        </span>
                        <span className="tl-right">
                          <span className="amt">
                            1.00
                            <span className="cur">
                              CCD
                            </span>
                          </span>
                          <a className="xlink" href="#">
                            {"e2a7…9f13 "}
                            <span className="ic i-external" aria-hidden="true"></span>
                          </a>
                        </span>
                      </div>
                    </div>
                  </section>
                </div>
                <aside className="col" style={{ gap: "20px" }}>
                  <section className="card col" style={{ gap: "12px" }}>
                    <div className="row between">
                      <h2 className="t-label">
                        Family treasury
                      </h2>
                      <span className="testnet">
                        Testnet
                      </span>
                    </div>
                    <span className="amt xl">
                      38.00
                      <span className="cur">
                        CCD
                      </span>
                    </span>
                    <span className="t-sm t-2">
                      Covers 3 more weeks of allowance (11.00 CCD / week)
                    </span>
                    <div className="row wrap">
                      <Link className="btn btn-secondary btn-sm" href="/parent/treasury">
                        Fund
                      </Link>
                      <Link className="btn btn-ghost btn-sm" href="/parent/treasury">
                        Allowances
                      </Link>
                    </div>
                  </section>
                  <section className="card col" style={{ gap: "14px" }}>
                    <div className="row between">
                      <h2 className="t-label">
                        Shared goals
                      </h2>
                      <Link href="/parent/goals" className="t-sm" style={{ fontWeight: "600" }}>
                        Manage
                      </Link>
                    </div>
                    <div className="col" style={{ gap: "8px" }}>
                      <div className="row between">
                        <strong className="t-sm">
                          Family trip to the zoo
                        </strong>
                        <span className="t-sm t-num">
                          14 / 40
                        </span>
                      </div>
                      <div className="progress" role="progressbar" aria-label="Family trip to the zoo" aria-valuenow="35" aria-valuemin="0" aria-valuemax="100">
                        <span style={{ width: "35%" }}></span>
                      </div>
                      <span className="t-xs t-3">
                        35% · Maya, Leo, Robin adding
                      </span>
                    </div>
                  </section>
                  <section className="card col" style={{ gap: "10px" }}>
                    <h2 className="t-label">
                      This week
                    </h2>
                    <div className="row between t-sm">
                      <span className="t-2">
                        Earned from lessons
                      </span>
                      <span className="amt pos">
                        +1.50
                        <span className="cur">
                          CCD
                        </span>
                      </span>
                    </div>
                    <div className="row between t-sm">
                      <span className="t-2">
                        Spent
                      </span>
                      <span className="amt">
                        3.00
                        <span className="cur">
                          CCD
                        </span>
                      </span>
                    </div>
                    <div className="row between t-sm">
                      <span className="t-2">
                        Saved to goals
                      </span>
                      <span className="amt">
                        2.00
                        <span className="cur">
                          CCD
                        </span>
                      </span>
                    </div>
                    <div className="row between t-sm">
                      <span className="t-2">
                        Refused
                      </span>
                      <span className="t-num" style={{ fontWeight: "650" }}>
                        3
                      </span>
                    </div>
                  </section>
                </aside>
              </div>
            </main>
            <nav className="tabbar" aria-label="Main">
              <Link href="/parent" aria-current="page">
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
              <Link href="/parent/goals">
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
