'use client';
// GENERATED from design/Settings.dc.html. Remove this line once you edit the file by hand, so a re-import leaves it alone.
import Link from 'next/link';
import { Fragment } from 'react';
import { DCLogic, useDC } from '@/lib/dc';

class Logic extends DCLogic {
  renderVals() {
    const N = [
      ['Refusals','When a shop says no to an agent',1,0],
      ['Requests from kids','“Ask a parent” approvals · later',1,1],
      ['Low treasury','Below 2 weeks of allowance',1,1],
      ['Goal reached','Any shared goal hits its target',1,0],
      ['Weekly summary','Mondays, after allowance · later',0,1]
    ];
    const notes = N.map(([name, desc, p, m]) => ({ name, desc, push: p ? 'on' : '', pushB: p ? 'true' : 'false', mail: m ? 'on' : '', mailB: m ? 'true' : 'false' }));
    return { theme: this.props.theme ?? 'light', notes };
  }
}

export default function Settings(props) {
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
            <Link className="nav" href="/parent/settings" aria-current="page">
              <span className="ic i-settings" aria-hidden="true"></span>
              Settings
            </Link>
          </aside>
          <div className="main">
            <header className="mbar">
              <strong>
                Settings
              </strong>
              <span className="testnet" style={{ marginLeft: "auto" }}>
                Testnet
              </span>
            </header>
            <header className="topbar">
              <span className="t-sm" style={{ fontWeight: "600" }}>
                Settings
              </span>
              <span className="testnet" style={{ marginLeft: "auto" }}>
                Testnet
              </span>
            </header>
            <main className="page">
              <h1 className="t-h2">
                Settings
              </h1>
              <div className="g2" style={{ alignItems: "start" }}>
                <div className="col" style={{ gap: "20px" }}>
                  <section className="card col" style={{ gap: "14px" }}>
                    <h2 className="t-h4">
                      Profile
                    </h2>
                    <div className="field">
                      <label htmlFor="s-name">
                        Name your family sees
                      </label>
                      <input id="s-name" className="input" defaultValue="Robin" />
                    </div>
                    <div className="field">
                      <label htmlFor="s-mail">
                        Email for notifications
                      </label>
                      <input id="s-mail" className="input" defaultValue="robin@example.com" />
                      <span className="hint">
                        Optional. Never shared with shops.
                      </span>
                    </div>
                    <div className="field">
                      <span className="lbl">
                        Theme
                      </span>
                      <div className="seg" role="group" aria-label="Theme">
                        <button type="button" aria-pressed="false">
                          Light
                        </button>
                        <button type="button" aria-pressed="false">
                          Dark
                        </button>
                        <button type="button" aria-pressed="true">
                          Match device
                        </button>
                      </div>
                    </div>
                  </section>
                  <section className="card col" style={{ gap: "14px" }}>
                    <h2 className="t-h4">
                      {"Wallet & verification"}
                    </h2>
                    <div className="row between wrap">
                      <div className="row">
                        <span className="chain chain-ccd">
                          <span className="glyph" aria-hidden="true"></span>
                          Concordium
                        </span>
                        <span className="hash">
                          {"4Gm2…x8Rt "}
                          <span className="ic i-copy" aria-hidden="true"></span>
                        </span>
                      </div>
                      <span className="pill pill-active">
                        <span className="ic i-check" aria-hidden="true"></span>
                        Connected
                      </span>
                    </div>
                    <div className="row between wrap">
                      <span className="pill pill-verified">
                        <span className="ic i-shield" aria-hidden="true"></span>
                        Verified adult
                      </span>
                      <a className="xlink" href="#">
                        {"proof 3kBx…Qm7P · 14 Nov "}
                        <span className="ic i-external" aria-hidden="true"></span>
                      </a>
                    </div>
                    <p className="t-xs t-3">
                      Your proof says “over 18” and nothing else. If you switch wallets you’ll prove again with the new one.
                    </p>
                    <div className="row wrap" style={{ gap: "8px" }}>
                      <button className="btn btn-secondary btn-sm">
                        Switch wallet
                      </button>
                      <button className="btn btn-ghost btn-sm">
                        Disconnect
                      </button>
                    </div>
                  </section>
                  <section className="card col" style={{ gap: "12px" }}>
                    <div className="row between">
                      <h2 className="t-h4">
                        Co-guardians
                      </h2>
                      <button className="btn btn-secondary btn-sm">
                        <span className="ic i-plus sm" aria-hidden="true"></span>
                        Invite
                      </button>
                    </div>
                    <p className="t-sm t-2">
                      A second adult who can pause agents and approve requests. They must prove they’re over 18 with their own wallet.
                    </p>
                    <div className="row between">
                      <div className="row">
                        <span className="avatar" style={{ "--av-bg": "var(--surface-3)", color: "var(--text)", fontWeight: "700" }}>
                          R
                        </span>
                        <div>
                          <strong className="t-sm">
                            Robin (you)
                          </strong>
                          <div className="t-xs t-3">
                            Owner
                          </div>
                        </div>
                      </div>
                      <span className="pill pill-verified">
                        <span className="ic i-shield" aria-hidden="true"></span>
                        Verified
                      </span>
                    </div>
                    <div className="row between">
                      <div className="row">
                        <span className="avatar" style={{ "--av-bg": "var(--surface-3)", color: "var(--text)", fontWeight: "700" }}>
                          S
                        </span>
                        <div>
                          <strong className="t-sm">
                            Sam
                          </strong>
                          <div className="t-xs t-3">
                            Invited 30 Nov · link expires in 5 days
                          </div>
                        </div>
                      </div>
                      <span className="pill pill-unverified">
                        <span className="ic i-clock" aria-hidden="true"></span>
                        Not yet verified
                      </span>
                    </div>
                  </section>
                </div>
                <div className="col" style={{ gap: "20px" }}>
                  <section className="card" style={{ padding: "20px 24px 8px" }}>
                    <div className="section-head">
                      <h2 className="t-h4">
                        Notifications
                      </h2>
                      <span className="t-xs t-3">
                        Push · Email
                      </span>
                    </div>
                    {(v.notes ?? []).map((n, i0) => (
                      <Fragment key={i0}>
                        <div className="rule">
                          <div>
                            <div className="name">
                              {n.name}
                            </div>
                            <div className="desc">
                              {n.desc}
                            </div>
                          </div>
                          <span className={`switch ${n.push}`} role="switch" aria-checked={n.pushB} aria-label={`${n.name} push`}>
                            <span className="track" aria-hidden="true"></span>
                          </span>
                          <span className={`switch ${n.mail}`} role="switch" aria-checked={n.mailB} aria-label={`${n.name} email`}>
                            <span className="track" aria-hidden="true"></span>
                          </span>
                        </div>
                      </Fragment>
                    ))}
                  </section>
                  <section className="card col" style={{ gap: "12px" }}>
                    <h2 className="t-h4">
                      {"Data & privacy"}
                    </h2>
                    <div className="well col" style={{ gap: "8px" }}>
                      <div className="row t-sm">
                        <span className="ic i-check sm" aria-hidden="true" style={{ color: "var(--pos)" }}></span>
                        We keep: first names, bean choice, age band, rules, activity
                      </div>
                      <div className="row t-sm">
                        <span className="ic i-x sm" aria-hidden="true" style={{ color: "var(--text-3)" }}></span>
                        We never keep: photos, birthdates, surnames, locations
                      </div>
                      <div className="row t-sm">
                        <span className="ic i-info sm" aria-hidden="true" style={{ color: "var(--info)" }}></span>
                        On chain (public, permanent): band, limits, status, payments, refusals
                      </div>
                    </div>
                    <div className="row wrap" style={{ gap: "8px" }}>
                      <button className="btn btn-secondary btn-sm">
                        <span className="ic i-external sm" aria-hidden="true"></span>
                        Export CSV
                      </button>
                      <button className="btn btn-secondary btn-sm">
                        Export JSON
                      </button>
                    </div>
                    <hr className="divider" />
                    <div className="row between wrap" style={{ gap: "10px" }}>
                      <div>
                        <strong className="t-sm">
                          Delete a child’s profile
                        </strong>
                        <div className="t-xs t-3">
                          Removes name and bean here. On-chain records stay, with no name attached.
                        </div>
                      </div>
                      <button className="btn btn-danger-outline btn-sm">
                        Delete…
                      </button>
                    </div>
                  </section>
                </div>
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
              <Link href="/parent/goals">
                <span className="ic i-target" aria-hidden="true"></span>
                Goals
              </Link>
              <Link href="/parent/settings" aria-current="page">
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
