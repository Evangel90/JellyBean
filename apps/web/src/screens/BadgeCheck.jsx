'use client';
// GENERATED from design/BadgeCheck.dc.html. Remove this line once you edit the file by hand, so a re-import leaves it alone.
import Link from 'next/link';
import { Fragment } from 'react';
import { DCLogic, useDC } from '@/lib/dc';

class Logic extends DCLogic {
  renderVals() {
    const cur = (this.state && this.state.result) || this.props.result || 'active';
    const R = {
      active: { pill: 'Active', pillCls: 'pill-active', pillIcon: 'i-check', bannerCls: 'pos', bannerIcon: 'i-check', headline: 'Can pay within its rules.', sub: 'A verified adult is accountable for this agent.' },
      paused: { pill: 'Paused', pillCls: 'pill-paused', pillIcon: 'i-pause', bannerCls: 'warn', bannerIcon: 'i-pause', headline: 'Paused by its guardian.', sub: 'Refuse payment for now. Nothing is wrong with the badge.' },
      revoked: { pill: 'Revoked', pillCls: 'pill-revoked', pillIcon: 'i-x', bannerCls: 'neg', bannerIcon: 'i-x', headline: 'Revoked for good.', sub: 'This agent can never pay again. Refuse payment.' }
    };
    const r = R[cur] || R.active;
    const tabs = [['active','Active'],['paused','Paused'],['revoked','Revoked'],['missing','Not found']].map(([id, label]) => ({ label, on: id === cur ? 'true' : 'false', pick: () => this.setState({ result: id }) }));
    return { theme: this.props.theme ?? 'light', r: Object.assign({ time: 'just now' }, r), tabs, isFound: cur !== 'missing', isMissing: cur === 'missing', submit: (e) => { e && e.preventDefault && e.preventDefault(); } };
  }
}

export default function BadgeCheck(props) {
  const v = useDC(Logic, props);
  return (
    <>
      <div className="jb" data-theme={v.theme} style={{ width: "100%", display: "flex", flexDirection: "column" }}>
        <nav style={{ display: "flex", alignItems: "center", gap: "16px", padding: "18px clamp(16px, 4vw, 56px)", borderBottom: "1px solid var(--border)" }}>
          <Link className="logo" href="/">
            <span className="avatar av-grape" style={{ width: "36px", height: "36px" }}>
              <svg viewBox="0 0 64 64" aria-hidden="true">
                <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                <circle cx="26" cy="32" r="3.2" fill="#1C1A2B"></circle>
                <circle cx="40" cy="32" r="3.2" fill="#1C1A2B"></circle>
                <path d="M28 41q5 4 10 0" stroke="#1C1A2B" strokeWidth="2.6" fill="none" strokeLinecap="round"></path>
              </svg>
            </span>
            JellyBean
          </Link>
          <span className="t-sm t-3 hide-phone">
            Badge check
          </span>
          <span className="testnet" style={{ marginLeft: "auto" }}>
            Testnet
          </span>
        </nav>
        <main style={{ maxWidth: "1080px", width: "100%", margin: "0 auto", padding: "clamp(28px, 6vw, 72px) clamp(16px, 4vw, 40px)", display: "flex", flexDirection: "column", gap: "32px" }}>
          <div className="col" style={{ gap: "12px", maxWidth: "680px" }}>
            <h1 className="t-h1">
              Check an agent badge
            </h1>
            <p className="t-lead">
              See whether an agent is allowed to pay, and whether a verified adult stands behind it. This page never shows who the child or parent is.
            </p>
          </div>
          <form className="card row wrap stack-phone" style={{ gap: "12px", padding: "16px" }} onSubmit={v.submit}>
            <label htmlFor="badge-id" className="t-sm" style={{ fontWeight: "600", width: "100%" }}>
              Badge ID or agent number
            </label>
            <div className="input-group grow" style={{ minWidth: "240px" }}>
              <span className="ic i-search" aria-hidden="true" style={{ color: "var(--text-3)" }}></span>
              <input id="badge-id" defaultValue="JyP9Vd7z2nNJMgAatVwM3" style={{ fontFamily: "var(--font-mono)", fontSize: "14px" }} />
            </div>
            <button type="button" className="btn btn-secondary">
              <span className="ic i-qr" aria-hidden="true"></span>
              Scan QR
            </button>
            <button type="submit" className="btn btn-primary">
              Check
            </button>
          </form>
          <div className="row wrap" style={{ gap: "10px" }}>
            <span className="t-xs t-3">
              Preview result:
            </span>
            <div className="seg" role="group" aria-label="Preview result state">
              {(v.tabs ?? []).map((t, i0) => (
                <Fragment key={i0}>
                  <button type="button" aria-pressed={t.on} onClick={t.pick}>
                    {t.label}
                  </button>
                </Fragment>
              ))}
            </div>
          </div>
          {v.isFound ? (
            <>
              <section className="card pad-lg" aria-live="polite" style={{ display: "flex", flexWrap: "wrap", gap: "32px" }}>
                <div className="col" style={{ flex: "1 1 380px", gap: "22px", minWidth: "0" }}>
                  <div className="row wrap between">
                    <div className="row" style={{ gap: "12px" }}>
                      <span className="avatar lg" style={{ "--av-bg": "var(--surface-2)", color: "var(--text-2)" }}>
                        <span className="ic i-shield xl" aria-hidden="true"></span>
                      </span>
                      <div>
                        <h2 className="t-h3">
                          Agent #1628
                        </h2>
                        <span className="hash">
                          {"JyP9Vd…gAatVwM3 "}
                          <span className="ic i-copy" aria-hidden="true"></span>
                        </span>
                      </div>
                    </div>
                    <span className={`pill ${v.r.pillCls}`} style={{ height: "32px", fontSize: "13px" }}>
                      <span className={`ic ${v.r.pillIcon}`} aria-hidden="true"></span>
                      {v.r.pill}
                    </span>
                  </div>
                  <div className={`banner ${v.r.bannerCls}`}>
                    <span className={`ic ${v.r.bannerIcon}`} aria-hidden="true"></span>
                    <div>
                      <strong>
                        {v.r.headline}
                      </strong>
                      {" "}
                      {v.r.sub}
                    </div>
                  </div>
                  <dl style={{ margin: "0", display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "16px" }}>
                    <div className="well col" style={{ gap: "4px" }}>
                      <dt className="t-label">
                        Verified adult
                      </dt>
                      <dd style={{ margin: "0", fontWeight: "650" }} className="row">
                        <span className="ic i-shield" aria-hidden="true" style={{ color: "var(--pos)" }}></span>
                        Yes · proof on chain
                      </dd>
                    </div>
                    <div className="well col" style={{ gap: "4px" }}>
                      <dt className="t-label">
                        Age band
                      </dt>
                      <dd style={{ margin: "0", fontWeight: "650" }}>
                        8–12
                      </dd>
                    </div>
                    <div className="well col" style={{ gap: "4px" }}>
                      <dt className="t-label">
                        Limit per purchase
                      </dt>
                      <dd style={{ margin: "0", fontWeight: "650" }}>
                        2.00 CCD
                      </dd>
                    </div>
                    <div className="well col" style={{ gap: "4px" }}>
                      <dt className="t-label">
                        Chains
                      </dt>
                      <dd style={{ margin: "0" }} className="row wrap">
                        <span className="chain chain-ccd">
                          <span className="glyph" aria-hidden="true"></span>
                          Concordium
                        </span>
                        <span className="chain chain-eth">
                          <span className="glyph" aria-hidden="true"></span>
                          Ethereum
                        </span>
                      </dd>
                    </div>
                  </dl>
                  <div className="row wrap" style={{ gap: "16px" }}>
                    <a className="xlink" href="#">
                      {"Rules record · block 12,984,113 "}
                      <span className="ic i-external" aria-hidden="true"></span>
                    </a>
                    <a className="xlink" href="#">
                      {"Adult proof · 3kBx…Qm7P "}
                      <span className="ic i-external" aria-hidden="true"></span>
                    </a>
                  </div>
                </div>
                <div className="col" style={{ flex: "0 1 220px", alignItems: "center", gap: "10px" }}>
                  <img src="/qr-sample.svg" alt="QR code for this badge" style={{ width: "180px", height: "180px", borderRadius: "12px", border: "1px solid var(--border)" }} />
                  <span className="t-xs t-3">
                    {"Checked "}
                    {v.r.time}
                  </span>
                </div>
              </section>
            </>
          ) : null}
          {v.isMissing ? (
            <>
              <section className="card pad-lg col" style={{ gap: "12px", alignItems: "flex-start" }}>
                <span className="pill pill-unverified">
                  <span className="ic i-alert" aria-hidden="true"></span>
                  Not found
                </span>
                <h2 className="t-h3">
                  No agent with that badge
                </h2>
                <p className="t-2">
                  Check the characters, or scan the QR code instead. If you’re a shop: treat this as “no verified adult” and don’t take payment.
                </p>
              </section>
            </>
          ) : null}
          <section className="g3">
            <div className="col" style={{ gap: "6px" }}>
              <span className="ic i-lock" aria-hidden="true" style={{ color: "var(--text-3)" }}></span>
              <strong>
                What you can’t see
              </strong>
              <p className="t-sm t-2">
                Names, faces, birthdates, places, balances, purchases. None of it is on this page or in the badge.
              </p>
            </div>
            <div className="col" style={{ gap: "6px" }}>
              <span className="ic i-shield" aria-hidden="true" style={{ color: "var(--text-3)" }}></span>
              <strong>
                How “verified adult” works
              </strong>
              <p className="t-sm t-2">
                The parent proved they’re over 18 with a zero-knowledge proof. Only the yes/no is recorded.
              </p>
            </div>
            <div className="col" style={{ gap: "6px" }}>
              <span className="ic i-store" aria-hidden="true" style={{ color: "var(--text-3)" }}></span>
              <strong>
                Running a shop?
              </strong>
              <p className="t-sm t-2">
                <Link href="/merchants">
                  Add this check to your checkout
                </Link>
                {" in a few lines."}
              </p>
            </div>
          </section>
        </main>
      </div>
    </>
  );
}
