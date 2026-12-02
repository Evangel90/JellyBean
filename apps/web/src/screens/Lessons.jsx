'use client';
// GENERATED from design/Lessons.dc.html. Remove this line once you edit the file by hand, so a re-import leaves it alone.
import Link from 'next/link';
import { Fragment } from 'react';
import { DCLogic, useDC } from '@/lib/dc';

class Logic extends DCLogic {
  renderVals() {
    const off = (this.state && this.state.off) || { 'Crypto basics': true };
    const T = [
      ['Needs and wants','What we must have, and what is nice to have','6+','i-bag','#DCF2E6','#12704F'],
      ['Saving for later','Jars, goals and waiting','6+','i-target','#E9E3FF','#5236C8'],
      ['Earning','Work, rewards and fair pay','8+','i-gift','#FFE7D7','#9E4116'],
      ['Prices and comparing','Same thing, different price','8+','i-search','#DCEEFC','#1D5CB4'],
      ['Sharing and giving','Gifts, charity, splitting','6+','i-users','#FCEFCC','#8A5300'],
      ['Spotting a scam','Too-good offers and pressure','13+','i-shield','#FBE3E7','#AF2440'],
      ['Crypto basics','Wallets, fees, why records matter','13+','i-wallet','#ECEAE3','#4B485C']
    ];
    const topics = T.map(([name, desc, band, icon, bg, fg]) => {
      const isOff = !!off[name];
      return { name, desc, band, icon, bg, fg, on: isOff ? '' : 'on', checked: isOff ? 'false' : 'true', state: isOff ? 'Off' : 'On', toggle: () => this.setState({ off: { ...off, [name]: !isOff } }) };
    });
    return { theme: this.props.theme ?? 'light', topics };
  }
}

export default function Lessons(props) {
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
            <Link className="nav" href="/parent/lessons" aria-current="page">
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
                Lessons
              </strong>
              <span className="testnet" style={{ marginLeft: "auto" }}>
                Testnet
              </span>
            </header>
            <header className="topbar">
              <span className="t-sm" style={{ fontWeight: "600" }}>
                Lessons
              </span>
              <span className="testnet" style={{ marginLeft: "auto" }}>
                Testnet
              </span>
            </header>
            <main className="page">
              <div className="col" style={{ gap: "4px" }}>
                <h1 className="t-h2">
                  Lessons
                </h1>
                <p className="t-2">
                  Short money lessons the agents teach. Finishing one pays a small reward from the treasury.
                </p>
              </div>
              <div className="g2">
                <article className="card col" style={{ gap: "14px" }}>
                  <div className="row">
                    <span className="avatar lg av-tangerine">
                      <svg viewBox="0 0 64 64" aria-hidden="true">
                        <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                        <circle cx="26" cy="32" r="3.2" fill="#1C1A2B"></circle>
                        <circle cx="40" cy="32" r="3.2" fill="#1C1A2B"></circle>
                        <path d="M28 41q5 4 10 0" stroke="#1C1A2B" strokeWidth="2.6" fill="none" strokeLinecap="round"></path>
                      </svg>
                    </span>
                    <div className="grow">
                      <h2 className="t-h4">
                        Maya · Bean
                      </h2>
                      <span className="t-xs t-3">
                        Band 8–12 · 8 lessons on
                      </span>
                    </div>
                  </div>
                  <div className="col" style={{ gap: "6px" }}>
                    <div className="row between t-sm">
                      <span className="t-2">
                        Finished
                      </span>
                      <strong className="t-num">
                        3 of 8
                      </strong>
                    </div>
                    <div className="progress" role="progressbar" aria-label="Maya lessons finished" aria-valuenow="3" aria-valuemin="0" aria-valuemax="8">
                      <span style={{ width: "37.5%" }}></span>
                    </div>
                  </div>
                  <div className="row between t-sm">
                    <span className="t-2">
                      Rewards paid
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
                      Last finished
                    </span>
                    <span>
                      Needs and wants · today
                    </span>
                  </div>
                  <div className="row between t-sm">
                    <span className="t-2">
                      Quiz score
                    </span>
                    <span>
                      4 of 5 right on average
                    </span>
                  </div>
                </article>
                <article className="card col" style={{ gap: "14px" }}>
                  <div className="row">
                    <span className="avatar lg av-sky">
                      <svg viewBox="0 0 64 64" aria-hidden="true">
                        <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                        <circle cx="26" cy="32" r="3.2" fill="#1C1A2B"></circle>
                        <circle cx="40" cy="32" r="3.2" fill="#1C1A2B"></circle>
                        <path d="M28 41q5 4 10 0" stroke="#1C1A2B" strokeWidth="2.6" fill="none" strokeLinecap="round"></path>
                      </svg>
                    </span>
                    <div className="grow">
                      <h2 className="t-h4">
                        Leo · Pip
                      </h2>
                      <span className="t-xs t-3">
                        Band 13–15 · 10 lessons on
                      </span>
                    </div>
                    <span className="pill pill-paused">
                      <span className="ic i-pause" aria-hidden="true"></span>
                      Rewards held
                    </span>
                  </div>
                  <div className="col" style={{ gap: "6px" }}>
                    <div className="row between t-sm">
                      <span className="t-2">
                        Finished
                      </span>
                      <strong className="t-num">
                        5 of 10
                      </strong>
                    </div>
                    <div className="progress" role="progressbar" aria-label="Leo lessons finished" aria-valuenow="5" aria-valuemin="0" aria-valuemax="10">
                      <span style={{ width: "50%" }}></span>
                    </div>
                  </div>
                  <div className="row between t-sm">
                    <span className="t-2">
                      Rewards paid
                    </span>
                    <span className="amt pos">
                      +2.50
                      <span className="cur">
                        CCD
                      </span>
                    </span>
                  </div>
                  <div className="row between t-sm">
                    <span className="t-2">
                      Waiting (agent paused)
                    </span>
                    <span className="amt">
                      0.50
                      <span className="cur">
                        CCD
                      </span>
                    </span>
                  </div>
                  <div className="row between t-sm">
                    <span className="t-2">
                      Last finished
                    </span>
                    <span>
                      Spotting a scam · Mon
                    </span>
                  </div>
                </article>
              </div>
              <div className="split">
                <section className="card" style={{ padding: "20px 24px 8px" }}>
                  <div className="section-head">
                    <h2 className="t-h4">
                      Topics
                    </h2>
                    <span className="t-xs t-3">
                      Switch off a topic to hide it from every agent
                    </span>
                  </div>
                  {(v.topics ?? []).map((t, i0) => (
                    <Fragment key={i0}>
                      <div className="rule">
                        <div className="row">
                          <span className="avatar" style={{ "--av-bg": t.bg, color: t.fg, borderRadius: "12px" }}>
                            <span className={`ic ${t.icon}`} aria-hidden="true"></span>
                          </span>
                          <div>
                            <div className="name">
                              {t.name}
                            </div>
                            <div className="desc">
                              {t.desc}
                            </div>
                          </div>
                        </div>
                        <span className="age">
                          {t.band}
                        </span>
                        <button className={`switch ${t.on}`} type="button" role="switch" aria-checked={t.checked} aria-label={t.name} onClick={t.toggle} style={{ background: "none", border: "0", padding: "0", color: "var(--text)", font: "inherit" }}>
                          <span className="track" aria-hidden="true"></span>
                          <span className="t-sm" style={{ width: "28px" }}>
                            {t.state}
                          </span>
                        </button>
                      </div>
                    </Fragment>
                  ))}
                </section>
                <aside className="col" style={{ gap: "20px" }}>
                  <section className="card col" style={{ gap: "14px" }}>
                    <h2 className="t-h4">
                      Reward per lesson
                    </h2>
                    <div className="input-group">
                      <input aria-label="Reward per lesson" defaultValue="0.50" />
                      <span className="unit">
                        CCD
                      </span>
                    </div>
                    <div className="seg" role="group" aria-label="Quick amounts">
                      <button type="button" aria-pressed="false">
                        0.25
                      </button>
                      <button type="button" aria-pressed="true">
                        0.50
                      </button>
                      <button type="button" aria-pressed="false">
                        1.00
                      </button>
                    </div>
                    <p className="t-xs t-3">
                      Paid once per lesson, when the quiz is finished — right or wrong. We reward finishing, not perfect scores.
                    </p>
                    <button className="btn btn-primary">
                      <span className="ic i-wallet" aria-hidden="true"></span>
                      Save · sign in wallet
                    </button>
                  </section>
                  <section className="card col" style={{ gap: "8px" }}>
                    <h2 className="t-label">
                      This month
                    </h2>
                    <div className="row between t-sm">
                      <span className="t-2">
                        Lessons finished
                      </span>
                      <strong>
                        8
                      </strong>
                    </div>
                    <div className="row between t-sm">
                      <span className="t-2">
                        Rewards paid
                      </span>
                      <span className="amt pos">
                        +4.00
                        <span className="cur">
                          CCD
                        </span>
                      </span>
                    </div>
                    <div className="row between t-sm">
                      <span className="t-2">
                        From treasury
                      </span>
                      <span className="t-3">
                        38.00 CCD left
                      </span>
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
