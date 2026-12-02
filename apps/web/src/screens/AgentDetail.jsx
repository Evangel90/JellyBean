'use client';
// GENERATED from design/AgentDetail.dc.html. Remove this line once you edit the file by hand, so a re-import leaves it alone.
import Link from 'next/link';
import { DCLogic, useDC } from '@/lib/dc';

class Logic extends DCLogic {
  renderVals() {
    const paused = (this.state && this.state.paused != null) ? this.state.paused : !!this.props.paused;
    const st = paused
      ? { cls: 'pill-paused', icon: 'i-pause', label: 'Paused', sw: '', switchHead: 'Paused', switchSub: 'Tap to resume · needs signature', btnBg: 'var(--warn-soft)' }
      : { cls: 'pill-active', icon: 'i-check', label: 'Active', sw: 'on', switchHead: 'Active', switchSub: 'Tap to pause · needs signature', btnBg: 'var(--surface-2)' };
    return { theme: this.props.theme ?? 'light', paused, pausedStr: paused ? 'true' : 'false', st, toggle: () => this.setState({ paused: !paused }) };
  }
}

export default function AgentDetail(props) {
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
          </aside>
          <div className="main">
            <header className="mbar">
              <Link className="btn btn-ghost btn-icon" href="/parent" aria-label="Back to Family">
                <span className="ic i-chevron" aria-hidden="true" style={{ transform: "rotate(180deg)" }}></span>
              </Link>
              <strong>
                Bean
              </strong>
              <span className="testnet" style={{ marginLeft: "auto" }}>
                Testnet
              </span>
            </header>
            <header className="topbar">
              <Link href="/parent" className="t-sm" style={{ color: "var(--text-3)" }}>
                Family
              </Link>
              <span className="ic i-chevron sm" aria-hidden="true" style={{ color: "var(--text-3)" }}></span>
              <span className="t-sm" style={{ fontWeight: "600" }}>
                Maya · Bean
              </span>
              <span className="testnet" style={{ marginLeft: "auto" }}>
                Testnet
              </span>
            </header>
            <main className="page">
              <div className="card row wrap between" style={{ gap: "20px", padding: "24px" }}>
                <div className="row" style={{ gap: "16px" }}>
                  <span className="avatar xl av-tangerine">
                    <svg viewBox="0 0 64 64" aria-hidden="true">
                      <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                      <circle cx="26" cy="32" r="3.2" fill="#1C1A2B"></circle>
                      <circle cx="40" cy="32" r="3.2" fill="#1C1A2B"></circle>
                      <path d="M28 41q5 4 10 0" stroke="#1C1A2B" strokeWidth="2.6" fill="none" strokeLinecap="round"></path>
                    </svg>
                  </span>
                  <div className="col" style={{ gap: "6px" }}>
                    <div className="row wrap" style={{ gap: "10px" }}>
                      <h1 className="t-h2">
                        Bean
                      </h1>
                      <span className={`pill ${v.st.cls}`}>
                        <span className={`ic ${v.st.icon}`} aria-hidden="true"></span>
                        {v.st.label}
                      </span>
                    </div>
                    <span className="t-2">
                      Maya’s agent · band 8–12
                    </span>
                    <span className="badge-chip" style={{ alignSelf: "flex-start" }}>
                      <span className="ic i-shield sm" aria-hidden="true"></span>
                      JyP9Vd…VwM3 · #1628
                      <button className="copy" aria-label="Copy badge id">
                        <span className="ic i-copy sm" aria-hidden="true"></span>
                      </button>
                    </span>
                  </div>
                </div>
                <button className="card flat row" style={{ gap: "14px", padding: "14px 18px", cursor: "pointer", background: v.st.btnBg, borderColor: "transparent", font: "inherit", color: "inherit", textAlign: "left" }} onClick={v.toggle} aria-pressed={v.pausedStr}>
                  <span className={`switch lg ${v.st.sw}`}>
                    <span className="track" aria-hidden="true"></span>
                  </span>
                  <span className="col" style={{ gap: "2px" }}>
                    <strong>
                      {v.st.switchHead}
                    </strong>
                    <span className="t-xs t-3">
                      {v.st.switchSub}
                    </span>
                  </span>
                </button>
              </div>
              {v.paused ? (
                <>
                  <div className="banner warn">
                    <span className="ic i-pause" aria-hidden="true"></span>
                    <div>
                      <strong>
                        Bean is paused.
                      </strong>
                      {" Every shop will refuse with “paused”. Allowance is held and paid when you resume. Lessons still work — rewards wait in a queue."}
                    </div>
                  </div>
                </>
              ) : null}
              <div className="split">
                <div className="col" style={{ gap: "20px", minWidth: "0" }}>
                  <section className="card" style={{ padding: "20px 24px 8px" }}>
                    <div className="section-head">
                      <h2 className="t-h4">
                        Rules
                      </h2>
                      <span className="t-xs t-3 row" style={{ gap: "6px" }}>
                        <span className="ic i-wallet sm" aria-hidden="true"></span>
                        Each change needs your wallet signature
                      </span>
                    </div>
                    <div className="rule">
                      <div>
                        <div className="name">
                          Age band
                        </div>
                        <div className="desc">
                          Public · shops check it
                        </div>
                      </div>
                      <span className="val">
                        8–12
                      </span>
                      <button className="btn btn-ghost btn-sm">
                        <span className="ic i-pencil sm" aria-hidden="true"></span>
                        Edit
                      </button>
                    </div>
                    <div className="rule editing">
                      <div className="row between wrap">
                        <div className="name">
                          Limit per purchase
                        </div>
                        <span className="pill pill-pending">
                          <span className="ic i-wallet" aria-hidden="true"></span>
                          Unsigned change
                        </span>
                      </div>
                      <div className="row wrap" style={{ gap: "10px" }}>
                        <div className="input-group" style={{ maxWidth: "220px" }}>
                          <input aria-label="Limit per purchase" defaultValue="3.00" />
                          <span className="unit">
                            CCD
                          </span>
                        </div>
                        <span className="t-sm t-3">
                          was 2.00 CCD
                        </span>
                      </div>
                      <div className="row wrap" style={{ gap: "8px" }}>
                        <button className="btn btn-primary btn-sm">
                          <span className="ic i-wallet sm" aria-hidden="true"></span>
                          Sign change
                        </button>
                        <button className="btn btn-ghost btn-sm">
                          Cancel
                        </button>
                      </div>
                    </div>
                    <div className="rule">
                      <div>
                        <div className="name">
                          Weekly allowance
                        </div>
                        <div className="desc">
                          Private · paid Mondays 08:00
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
                      <div>
                        <div className="name">
                          Shops
                        </div>
                        <div className="desc">
                          Family shop + any shop that checks badges
                        </div>
                      </div>
                      <span className="val">
                        All
                      </span>
                      <button className="btn btn-ghost btn-sm">
                        <span className="ic i-pencil sm" aria-hidden="true"></span>
                        Edit
                      </button>
                    </div>
                    <div className="row between wrap" style={{ padding: "12px 0", gap: "8px" }}>
                      <span className="t-xs t-3">
                        Last change signed 28 Nov · 14:02
                      </span>
                      <a className="xlink" href="#">
                        {"rules block 12,984,113 "}
                        <span className="ic i-external" aria-hidden="true"></span>
                      </a>
                    </div>
                  </section>
                  <section className="card" style={{ padding: "8px 20px 4px" }}>
                    <div className="section-head" style={{ padding: "12px 4px 4px" }}>
                      <h2 className="t-h4">
                        Bean’s timeline
                      </h2>
                      <Link href="/parent/timeline" className="t-sm" style={{ fontWeight: "600" }}>
                        Open full timeline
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
                          Family shop · 16:55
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
                          Family shop · 16:50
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
                          Family shop · 16:47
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
                          16:42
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
                    </div>
                  </section>
                </div>
                <aside className="col" style={{ gap: "20px" }}>
                  <section className="card col" style={{ gap: "12px" }}>
                    <div className="row between">
                      <h2 className="t-label">
                        Balance
                      </h2>
                      <span className="testnet">
                        Testnet
                      </span>
                    </div>
                    <span className="amt xl">
                      4.50
                      <span className="cur">
                        CCD
                      </span>
                    </span>
                    <div className="row wrap" style={{ gap: "8px" }}>
                      <button className="btn btn-primary btn-sm">
                        <span className="ic i-plus sm" aria-hidden="true"></span>
                        Top up
                      </button>
                      <span className="t-xs t-3">
                        from treasury (38.00 CCD)
                      </span>
                    </div>
                  </section>
                  <section className="card col" style={{ gap: "12px", alignItems: "center" }}>
                    <h2 className="t-label" style={{ alignSelf: "flex-start" }}>
                      Badge
                    </h2>
                    <img src="/qr-sample.svg" alt="QR code for Bean’s badge" style={{ width: "168px", height: "168px", borderRadius: "10px", border: "1px solid var(--border)" }} />
                    <span className="hash">
                      {"JyP9Vd7z2nNJMgAatVwM3 "}
                      <span className="ic i-copy" aria-hidden="true"></span>
                    </span>
                    <Link href="/check" className="t-sm" style={{ fontWeight: "600" }}>
                      See what shops see
                    </Link>
                  </section>
                  <section className="card col" style={{ gap: "12px" }}>
                    <h2 className="t-label">
                      Linked wallets
                    </h2>
                    <div className="row between">
                      <span className="chain chain-ccd">
                        <span className="glyph" aria-hidden="true"></span>
                        Concordium
                      </span>
                      <a className="xlink" href="#">
                        {"3Fy7…uP2k "}
                        <span className="ic i-external" aria-hidden="true"></span>
                      </a>
                    </div>
                    <div className="row between">
                      <span className="chain chain-eth">
                        <span className="glyph" aria-hidden="true"></span>
                        Ethereum
                      </span>
                      <a className="xlink" href="#">
                        {"0x7d1e…a90b "}
                        <span className="ic i-external" aria-hidden="true"></span>
                      </a>
                    </div>
                    <p className="t-xs t-3">
                      Same identity and rules on both. A shop on Ethereum reads the rules from Concordium.
                    </p>
                  </section>
                  <section className="card col" style={{ gap: "12px", borderColor: "var(--neg)" }}>
                    <h2 className="t-label" style={{ color: "var(--neg)" }}>
                      Danger zone
                    </h2>
                    <p className="t-sm t-2">
                      Revoking is permanent. Bean can never pay again; the balance returns to the treasury. Use pause if you only need a break.
                    </p>
                    <button className="btn btn-danger-outline btn-sm" style={{ alignSelf: "flex-start" }}>
                      <span className="ic i-trash sm" aria-hidden="true"></span>
                      Revoke Bean…
                    </button>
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
