'use client';
// Parent timeline: every payment and refusal for the family's agents, read from chain through the API.
import Link from 'next/link';
import { Fragment } from 'react';
import { DCLogic, useDC } from '@/lib/dc';
import { toRow, useApi } from '@/lib/live';

class Logic extends DCLogic {
  renderVals() {
    const s = this.state || {};
    const { data, error, loading } = this.props.live;
    const agents = data?.agents ?? [];
    const byId = Object.fromEntries(agents.map((a) => [a.tokenId, a]));
    const kid = s.kid || 'all', type = s.type || 'all';
    const all = (data?.recent ?? []).map((e) => toRow(e, byId[e.tokenId]));
    const shown = all.filter((r) => (kid === 'all' || r.k === kid) && (type === 'all' || r.t === type));
    const sel = shown.some((r) => r.id === s.sel) ? s.sel : shown[0]?.id;
    const rows = shown.map((r) => ({
      ...r, chain: 'Concordium', chainCls: 'chain-ccd',
      sel: r.id === sel ? 'true' : 'false', bg: r.id === sel ? 'var(--surface-2)' : 'transparent', pick: () => this.setState({ sel: r.id })
    }));
    const d0 = shown.find((r) => r.id === sel);
    const d = d0 ? { ...d0, isEth: false, status: d0.isRefused ? 'Refused' : 'Confirmed', pill: d0.isRefused ? 'pill-revoked' : 'pill-active', icon: d0.isRefused ? 'i-x' : 'i-check', rulesHref: `/parent/agents/${d0.k}` } : null;
    const kids = [['all', 'Everyone'], ...agents.map((a) => [a.tokenId, a.profile.child])].map(([id, label]) => ({ label, on: id === kid ? 'true' : 'false', pick: () => this.setState({ kid: id }) }));
    const types = [['all','All'],['purchase','Purchases'],['reward','Rewards'],['allowance','Allowance'],['goal','Goals'],['refused','Refused']].map(([id, label]) => ({ label, on: id === type ? 'true' : 'false', cls: id === type ? 'btn-primary' : 'btn-secondary', pick: () => this.setState({ type: id }) }));
    const offline = Boolean(data?.timelineUnavailable) && all.length === 0;
    const waiting = loading && !data;
    const emptyHead = waiting ? 'Reading the chain…' : error || offline ? 'The timeline could not be loaded' : 'No activity here yet';
    const emptyBody = waiting ? 'Fetching payments and refusals from Concordium.'
      : offline ? 'The activity history could not be reached just now. Reload in a moment.'
      : error ? `${error.message}. Check that the JellyBean API is running, then reload.`
      : 'Try another filter.';
    return { theme: this.props.theme ?? 'light', rows, d, kids, types, empty: rows.length === 0, emptyHead, emptyBody };
  }
}

export default function Timeline(props) {
  const live = useApi('/family');
  const v = useDC(Logic, { ...props, live });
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
                          {v.emptyHead}
                        </strong>
                        <p className="t-sm t-2">
                          {v.emptyBody}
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
                            {r.metaWho}
                            {" "}
                            <span className={`chain ${r.chainCls}`}>
                              <span className="glyph" aria-hidden="true"></span>
                              {r.chain}
                            </span>
                          </span>
                          <span className="tl-right">
                            {r.hasAmt ? (
                              <span className={`amt ${r.amtCls}`}>
                                {r.amt}
                                <span className="cur">
                                  CCD
                                </span>
                              </span>
                            ) : null}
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
                {v.d ? (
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
                      {v.d.amtText}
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
                      <a className="xlink" href={v.d.txUrl} target="_blank" rel="noreferrer">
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
                        <Link className="btn btn-secondary btn-sm" href={v.d.rulesHref}>
                          {`Review ${v.d.agentName}’s rules`}
                        </Link>
                        <button className="btn btn-ghost btn-sm">
                          {`Talk to ${v.d.childName} about it`}
                        </button>
                      </div>
                    </>
                  ) : null}
                </aside>
                ) : null}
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
