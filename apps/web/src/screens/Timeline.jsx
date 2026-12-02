'use client';
// GENERATED from design/Timeline.dc.html. Remove this line once you edit the file by hand, so a re-import leaves it alone.
import Link from 'next/link';
import { Fragment } from 'react';
import { DCLogic, useDC } from '@/lib/dc';

class Logic extends DCLogic {
  renderVals() {
    const s = this.state || {};
    const kid = s.kid || 'all', type = s.type || 'all', sel = s.sel ?? 1;
    const R = [
      { id: 0, k: 'maya', t: 'refused', what: 'Refused · Game console', reason: '— over the limit', who: 'Maya · Bean', where: 'Family shop', time: '16:55', full: 'Wed 2 Dec, 16:55:12', amt: '50.00', amtCls: 'void', tx: '9a04…5c1d', why: 'Game console costs 50.00 CCD. Bean’s limit is 2.00 CCD per purchase.', rule: 'Limit per purchase' },
      { id: 1, k: 'maya', t: 'refused', what: 'Refused · Space game', reason: '— age limit', who: 'Maya · Bean', where: 'Family shop', time: '16:50', full: 'Wed 2 Dec, 16:50:31', amt: '1.50', amtCls: 'void', tx: '77d2…e0f4', why: 'Space game is for ages 13+. Bean’s band is 8–12.', rule: 'Age band' },
      { id: 2, k: 'maya', t: 'purchase', what: 'Bought · Story book', reason: '', who: 'Maya · Bean', where: 'Family shop', time: '16:47', full: 'Wed 2 Dec, 16:47:02', amt: '−1.00', amtCls: 'neg', tx: 'b81c…3e90', rule: 'All passed' },
      { id: 3, k: 'maya', t: 'reward', what: 'Lesson reward · Needs and wants', reason: '', who: 'Maya · Bean', where: 'Lessons', time: '16:42', full: 'Wed 2 Dec, 16:42:20', amt: '+0.50', amtCls: 'pos', tx: '4c9e…01ab', rule: 'Lesson finished' },
      { id: 4, k: 'maya', t: 'goal', what: 'Added to goal · Family trip to the zoo', reason: '', who: 'Maya · Bean', where: 'Shared goal', time: '12:10', full: 'Wed 2 Dec, 12:10:44', amt: '1.00', amtCls: '', tx: 'e2a7…9f13', rule: 'Goal: anyone can add' },
      { id: 5, k: 'leo', t: 'refused', what: 'Refused · Movie ticket', reason: '— agent paused', who: 'Leo · Pip', where: 'Kite & Pebble', time: 'Yesterday 18:20', full: 'Tue 1 Dec, 18:20:09', amt: '3.00', amtCls: 'void', tx: 'c4d1…2b7a', why: 'Pip was paused by Robin, so every shop says no until it’s resumed.', rule: 'Status' },
      { id: 6, k: 'leo', t: 'purchase', what: 'Bought · Comic pack', reason: '', who: 'Leo · Pip', where: 'Kite & Pebble', time: 'Yesterday 11:05', full: 'Tue 1 Dec, 11:05:51', amt: '−2.00', amtCls: 'neg', tx: '2e1f…77a0', eth: true, rule: 'All passed' },
      { id: 7, k: 'maya', t: 'allowance', what: 'Allowance received', reason: '', who: 'Maya · Bean', where: 'Treasury', time: 'Mon 08:00', full: 'Mon 30 Nov, 08:00:00', amt: '+5.00', amtCls: 'pos', tx: '6b30…ad41', rule: 'Weekly allowance' }
    ];
    const ICO = { refused: ['no','i-x'], purchase: ['out','i-bag'], reward: ['in','i-gift'], goal: ['goal','i-target'], allowance: ['in','i-calendar'] };
    const rows = R.filter((r) => (kid === 'all' || r.k === kid) && (type === 'all' || r.t === type)).map((r) => ({
      ...r, ico: ICO[r.t][0], icon: ICO[r.t][1], chain: r.eth ? 'Ethereum' : 'Concordium', chainCls: r.eth ? 'chain-eth' : 'chain-ccd',
      sel: r.id === sel ? 'true' : 'false', bg: r.id === sel ? 'var(--surface-2)' : 'transparent', pick: () => this.setState({ sel: r.id })
    }));
    const d0 = R.find((r) => r.id === sel) || R[0];
    const refused = d0.t === 'refused';
    const d = { ...d0, isRefused: refused, isEth: !!d0.eth, status: refused ? 'Refused' : 'Confirmed', pill: refused ? 'pill-revoked' : 'pill-active', icon: refused ? 'i-x' : 'i-check' };
    const kids = [['all','Everyone'],['maya','Maya'],['leo','Leo']].map(([id, label]) => ({ label, on: id === kid ? 'true' : 'false', pick: () => this.setState({ kid: id }) }));
    const types = [['all','All'],['purchase','Purchases'],['reward','Rewards'],['allowance','Allowance'],['goal','Goals'],['refused','Refused']].map(([id, label]) => ({ label, on: id === type ? 'true' : 'false', cls: id === type ? 'btn-primary' : 'btn-secondary', pick: () => this.setState({ type: id }) }));
    return { theme: this.props.theme ?? 'light', rows, d, kids, types, empty: rows.length === 0 };
  }
}

export default function Timeline(props) {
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
            <Link className="nav" href="/parent/timeline" aria-current="page">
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
              <strong>
                Timeline
              </strong>
              <span className="testnet" style={{ marginLeft: "auto" }}>
                Testnet
              </span>
              <button className="btn btn-ghost btn-icon" aria-label="Export">
                <span className="ic i-external" aria-hidden="true"></span>
              </button>
            </header>
            <header className="topbar">
              <span className="t-sm" style={{ fontWeight: "600" }}>
                Timeline
              </span>
              <span className="testnet" style={{ marginLeft: "auto" }}>
                Testnet
              </span>
            </header>
            <main className="page">
              <div className="section-head">
                <div className="col" style={{ gap: "4px" }}>
                  <h1 className="t-h2">
                    Timeline
                  </h1>
                  <p className="t-2">
                    Every payment and every refusal, as recorded on chain.
                  </p>
                </div>
                <button className="btn btn-secondary hide-phone">
                  Export CSV
                </button>
              </div>
              <div className="row wrap" style={{ gap: "12px" }}>
                <div className="seg" role="group" aria-label="Child">
                  {(v.kids ?? []).map((k, i0) => (
                    <Fragment key={i0}>
                      <button type="button" aria-pressed={k.on} onClick={k.pick}>
                        {k.label}
                      </button>
                    </Fragment>
                  ))}
                </div>
                <div className="row wrap scroll-x" style={{ gap: "6px" }} role="group" aria-label="Type">
                  {(v.types ?? []).map((t, i0) => (
                    <Fragment key={i0}>
                      <button type="button" className={`btn btn-sm ${t.cls}`} aria-pressed={t.on} onClick={t.pick} style={{ borderRadius: "999px" }}>
                        {t.label}
                      </button>
                    </Fragment>
                  ))}
                </div>
              </div>
              <div className="split">
                <section className="card" style={{ padding: "4px 20px" }} aria-label="Activity">
                  {v.empty ? (
                    <>
                      <div className="col" style={{ alignItems: "center", textAlign: "center", padding: "48px 12px", gap: "10px" }}>
                        <span className="ic i-clock xl" aria-hidden="true" style={{ color: "var(--text-3)" }}></span>
                        <strong>
                          No activity here yet
                        </strong>
                        <p className="t-sm t-2">
                          Try another filter. Allowance is paid on Mondays.
                        </p>
                      </div>
                    </>
                  ) : null}
                  <div className="tl">
                    {(v.rows ?? []).map((r, i0) => (
                      <Fragment key={i0}>
                        <button type="button" className="tl-row" onClick={r.pick} aria-pressed={r.sel} style={{ width: "100%", textAlign: "left", background: r.bg, borderLeft: "0", borderRight: "0", borderTop: "0", font: "inherit", color: "inherit", cursor: "pointer", borderRadius: "10px" }}>
                          <span className={`tl-ico ${r.ico}`}>
                            <span className={`ic ${r.icon}`} aria-hidden="true"></span>
                          </span>
                          <span className="tl-what">
                            {r.what}
                            {" "}
                            <span className="tl-reason">
                              {r.reason}
                            </span>
                          </span>
                          <span className="tl-meta">
                            {r.who}
                            {" · "}
                            {r.where}
                            {" · "}
                            {r.time}
                            {" "}
                            <span className={`chain ${r.chainCls}`}>
                              <span className="glyph" aria-hidden="true"></span>
                              {r.chain}
                            </span>
                          </span>
                          <span className="tl-right">
                            <span className={`amt ${r.amtCls}`}>
                              {r.amt}
                              <span className="cur">
                                CCD
                              </span>
                            </span>
                            <span className="xlink">
                              {r.tx}
                              {" "}
                              <span className="ic i-external" aria-hidden="true"></span>
                            </span>
                          </span>
                        </button>
                      </Fragment>
                    ))}
                  </div>
                </section>
                <aside className="card col" style={{ gap: "16px" }} aria-label="Selected entry">
                  <div className="row between">
                    <span className="t-label">
                      Entry detail
                    </span>
                    <span className={`pill ${v.d.pill}`}>
                      <span className={`ic ${v.d.icon}`} aria-hidden="true"></span>
                      {v.d.status}
                    </span>
                  </div>
                  <h2 className="t-h3">
                    {v.d.what}
                  </h2>
                  {v.d.isRefused ? (
                    <>
                      <div className="refusal">
                        <span className="ri">
                          <span className="ic i-x" aria-hidden="true"></span>
                        </span>
                        <div>
                          <h4>
                            Why it was refused
                          </h4>
                          <p>
                            {v.d.why}
                          </p>
                        </div>
                      </div>
                    </>
                  ) : null}
                  <dl className="sig-preview" style={{ margin: "0" }}>
                    <dt>
                      Child
                    </dt>
                    <dd>
                      {v.d.who}
                    </dd>
                    <dt>
                      Where
                    </dt>
                    <dd>
                      {v.d.where}
                    </dd>
                    <dt>
                      Amount
                    </dt>
                    <dd>
                      {v.d.amt}
                      {" CCD"}
                    </dd>
                    <dt>
                      When
                    </dt>
                    <dd>
                      {v.d.full}
                    </dd>
                    <dt>
                      Rule checked
                    </dt>
                    <dd>
                      {v.d.rule}
                    </dd>
                  </dl>
                  <div className="col" style={{ gap: "8px" }}>
                    <span className="t-label">
                      On chain
                    </span>
                    <div className="row between">
                      <span className="chain chain-ccd">
                        <span className="glyph" aria-hidden="true"></span>
                        Concordium
                      </span>
                      <a className="xlink" href="#">
                        {v.d.tx}
                        {" "}
                        <span className="ic i-external" aria-hidden="true"></span>
                      </a>
                    </div>
                    {v.d.isEth ? (
                      <>
                        <div className="row between">
                          <span className="chain chain-eth">
                            <span className="glyph" aria-hidden="true"></span>
                            Ethereum
                          </span>
                          <a className="xlink" href="#">
                            {"0x91c…4d2e "}
                            <span className="ic i-external" aria-hidden="true"></span>
                          </a>
                        </div>
                      </>
                    ) : null}
                  </div>
                  {v.d.isRefused ? (
                    <>
                      <div className="row wrap" style={{ gap: "8px" }}>
                        <Link className="btn btn-secondary btn-sm" href="/parent/agents/1628">
                          Review Bean’s rules
                        </Link>
                        <button className="btn btn-ghost btn-sm">
                          Talk to Maya about it
                        </button>
                      </div>
                    </>
                  ) : null}
                </aside>
              </div>
            </main>
            <nav className="tabbar" aria-label="Main">
              <Link href="/parent">
                <span className="ic i-home" aria-hidden="true"></span>
                Family
              </Link>
              <Link href="/parent/timeline" aria-current="page">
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
