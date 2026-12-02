'use client';
// GENERATED from design/Treasury.dc.html. Remove this line once you edit the file by hand, so a re-import leaves it alone.
import Link from 'next/link';
import { DCLogic, useDC } from '@/lib/dc';

class Logic extends DCLogic {
  renderVals() { return { theme: this.props.theme ?? 'light' }; }
}

export default function Treasury(props) {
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
            <Link className="nav" href="/parent/treasury" aria-current="page">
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
          </aside>
          <div className="main">
            <header className="mbar">
              <strong>
                Treasury
              </strong>
              <span className="testnet" style={{ marginLeft: "auto" }}>
                Testnet
              </span>
            </header>
            <header className="topbar">
              <span className="t-sm" style={{ fontWeight: "600" }}>
                {"Treasury & allowance"}
              </span>
              <span className="testnet" style={{ marginLeft: "auto" }}>
                Testnet
              </span>
            </header>
            <main className="page">
              <h1 className="t-h2">
                {"Treasury & allowance"}
              </h1>
              <div className="banner warn" role="status">
                <span className="ic i-alert" aria-hidden="true"></span>
                <div className="grow">
                  <strong>
                    Low-balance warning (shown below 2 weeks of allowance).
                  </strong>
                  {" Treasury covers 3 weeks today, so this banner is a preview of the state."}
                </div>
              </div>
              <div className="split">
                <div className="col" style={{ gap: "20px", minWidth: "0" }}>
                  <section className="card pad-lg col" style={{ gap: "18px" }}>
                    <div className="row between wrap">
                      <span className="t-label">
                        Family treasury
                      </span>
                      <a className="xlink" href="#">
                        {"treasury 5Hq2…Lr9c "}
                        <span className="ic i-external" aria-hidden="true"></span>
                      </a>
                    </div>
                    <div className="row wrap" style={{ gap: "12px", alignItems: "baseline" }}>
                      <span className="amt xl">
                        38.00
                        <span className="cur">
                          CCD
                        </span>
                      </span>
                      <span className="testnet">
                        Testnet
                      </span>
                    </div>
                    <div className="col" style={{ gap: "6px" }}>
                      <div className="progress brand" role="progressbar" aria-label="Weeks covered" aria-valuenow="3" aria-valuemin="0" aria-valuemax="8">
                        <span style={{ width: "37%" }}></span>
                      </div>
                      <span className="t-xs t-3">
                        Covers about 3 weeks of allowance (11.00 CCD / week)
                      </span>
                    </div>
                    <hr className="divider" />
                    <div className="row wrap" style={{ gap: "12px", alignItems: "flex-end" }}>
                      <div className="field grow" style={{ minWidth: "180px" }}>
                        <label htmlFor="fund-amt">
                          Add from your wallet
                        </label>
                        <div className="input-group">
                          <input id="fund-amt" defaultValue="20.00" />
                          <span className="unit">
                            CCD
                          </span>
                        </div>
                      </div>
                      <button className="btn btn-primary">
                        <span className="ic i-wallet" aria-hidden="true"></span>
                        Fund treasury
                      </button>
                    </div>
                    <div className="row wrap" style={{ gap: "6px" }}>
                      <button className="btn btn-secondary btn-sm">
                        + 11 (1 week)
                      </button>
                      <button className="btn btn-secondary btn-sm">
                        + 44 (4 weeks)
                      </button>
                    </div>
                  </section>
                  <section className="card" style={{ padding: "20px 24px 8px" }}>
                    <div className="section-head">
                      <h2 className="t-h4">
                        Weekly allowance
                      </h2>
                      <span className="t-xs t-3">
                        Changes need a wallet signature
                      </span>
                    </div>
                    <div className="rule">
                      <div className="row">
                        <span className="avatar av-tangerine">
                          <svg viewBox="0 0 64 64" aria-hidden="true">
                            <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                            <circle cx="26" cy="32" r="3.2" fill="#1C1A2B"></circle>
                            <circle cx="40" cy="32" r="3.2" fill="#1C1A2B"></circle>
                            <path d="M28 41q5 4 10 0" stroke="#1C1A2B" strokeWidth="2.6" fill="none" strokeLinecap="round"></path>
                          </svg>
                        </span>
                        <div>
                          <div className="name">
                            Maya · Bean
                          </div>
                          <div className="desc">
                            Next: Mon 7 Dec, 08:00
                          </div>
                        </div>
                      </div>
                      <span className="val">
                        5.00 CCD
                      </span>
                      <button className="btn btn-ghost btn-sm">
                        <span className="ic i-pencil sm" aria-hidden="true"></span>
                        Edit
                      </button>
                    </div>
                    <div className="rule">
                      <div className="row">
                        <span className="avatar av-sky">
                          <svg viewBox="0 0 64 64" aria-hidden="true">
                            <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                            <circle cx="26" cy="32" r="3.2" fill="#1C1A2B"></circle>
                            <circle cx="40" cy="32" r="3.2" fill="#1C1A2B"></circle>
                            <path d="M28 41q5 4 10 0" stroke="#1C1A2B" strokeWidth="2.6" fill="none" strokeLinecap="round"></path>
                          </svg>
                        </span>
                        <div>
                          <div className="name">
                            Leo · Pip
                          </div>
                          <div className="desc row" style={{ gap: "6px" }}>
                            <span className="pill pill-paused" style={{ height: "20px", fontSize: "11px" }}>
                              <span className="ic i-pause" aria-hidden="true"></span>
                              Paused
                            </span>
                            held until resumed
                          </div>
                        </div>
                      </div>
                      <span className="val">
                        6.00 CCD
                      </span>
                      <button className="btn btn-ghost btn-sm">
                        <span className="ic i-pencil sm" aria-hidden="true"></span>
                        Edit
                      </button>
                    </div>
                  </section>
                  <section className="card" style={{ padding: "8px 20px 4px" }}>
                    <div className="section-head" style={{ padding: "12px 4px 4px" }}>
                      <h2 className="t-h4">
                        Payout history
                      </h2>
                    </div>
                    <div className="tl">
                      <div className="tl-row">
                        <span className="tl-ico in">
                          <span className="ic i-calendar" aria-hidden="true"></span>
                        </span>
                        <span className="tl-what">
                          Allowance · Maya
                        </span>
                        <span className="tl-meta">
                          Mon 30 Nov · 08:00
                        </span>
                        <span className="tl-right">
                          <span className="amt">
                            5.00
                            <span className="cur">
                              CCD
                            </span>
                          </span>
                          <a className="xlink" href="#">
                            {"6b30…ad41 "}
                            <span className="ic i-external" aria-hidden="true"></span>
                          </a>
                        </span>
                      </div>
                      <div className="tl-row">
                        <span className="tl-ico in">
                          <span className="ic i-calendar" aria-hidden="true"></span>
                        </span>
                        <span className="tl-what">
                          Allowance · Leo
                        </span>
                        <span className="tl-meta">
                          Mon 30 Nov · 08:00
                        </span>
                        <span className="tl-right">
                          <span className="amt">
                            6.00
                            <span className="cur">
                              CCD
                            </span>
                          </span>
                          <a className="xlink" href="#">
                            {"6b31…0c22 "}
                            <span className="ic i-external" aria-hidden="true"></span>
                          </a>
                        </span>
                      </div>
                      <div className="tl-row">
                        <span className="tl-ico goal">
                          <span className="ic i-wallet" aria-hidden="true"></span>
                        </span>
                        <span className="tl-what">
                          Funded by Robin
                        </span>
                        <span className="tl-meta">
                          Sun 29 Nov · 19:14
                        </span>
                        <span className="tl-right">
                          <span className="amt pos">
                            +40.00
                            <span className="cur">
                              CCD
                            </span>
                          </span>
                          <a className="xlink" href="#">
                            {"f019…7e5d "}
                            <span className="ic i-external" aria-hidden="true"></span>
                          </a>
                        </span>
                      </div>
                      <div className="tl-row">
                        <span className="tl-ico no">
                          <span className="ic i-alert" aria-hidden="true"></span>
                        </span>
                        <span className="tl-what">
                          {"Allowance failed · Leo "}
                          <span className="tl-reason">
                            — treasury empty
                          </span>
                        </span>
                        <span className="tl-meta">
                          Mon 23 Nov · 08:00 · retried 19:20
                        </span>
                        <span className="tl-right">
                          <span className="pill pill-active">
                            <span className="ic i-check" aria-hidden="true"></span>
                            Paid on retry
                          </span>
                        </span>
                      </div>
                    </div>
                  </section>
                </div>
                <aside className="col" style={{ gap: "20px" }}>
                  <section className="card col" style={{ gap: "12px" }}>
                    <span className="t-label">
                      Next payout
                    </span>
                    <div className="row" style={{ gap: "12px" }}>
                      <span className="avatar" style={{ "--av-bg": "var(--brand-soft)", color: "var(--brand-ink)" }}>
                        <span className="ic i-calendar" aria-hidden="true"></span>
                      </span>
                      <div>
                        <strong>
                          Monday 7 December
                        </strong>
                        <div className="t-sm t-3">
                          08:00 · automatic
                        </div>
                      </div>
                    </div>
                    <div className="row between t-sm">
                      <span className="t-2">
                        Maya
                      </span>
                      <span className="amt">
                        5.00
                        <span className="cur">
                          CCD
                        </span>
                      </span>
                    </div>
                    <div className="row between t-sm">
                      <span className="t-2">
                        Leo (paused)
                      </span>
                      <span className="amt void">
                        6.00
                        <span className="cur">
                          CCD
                        </span>
                      </span>
                    </div>
                    <hr className="divider" />
                    <div className="row between">
                      <strong>
                        Total
                      </strong>
                      <span className="amt">
                        5.00
                        <span className="cur">
                          CCD
                        </span>
                      </span>
                    </div>
                  </section>
                  <section className="card col" style={{ gap: "10px" }}>
                    <span className="t-label">
                      Empty state
                    </span>
                    <div className="well col" style={{ alignItems: "center", textAlign: "center", gap: "8px", padding: "24px" }}>
                      <span className="ic i-wallet xl" aria-hidden="true" style={{ color: "var(--text-3)" }}></span>
                      <strong>
                        Your treasury is empty
                      </strong>
                      <p className="t-sm t-2">
                        Allowances pause until you add funds. Nothing else is affected.
                      </p>
                      <button className="btn btn-primary btn-sm">
                        Fund treasury
                      </button>
                    </div>
                  </section>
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
              <Link href="/parent/treasury" aria-current="page">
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
