'use client';
// GENERATED from design/ChildGoals.dc.html. Remove this line once you edit the file by hand, so a re-import leaves it alone.
import Link from 'next/link';
import { Fragment } from 'react';
import { DCLogic, useDC } from '@/lib/dc';

class Logic extends DCLogic {
  renderVals() {
    const s = this.state || {};
    const done = s.done != null ? s.done : !!this.props.celebrate;
    const pick = s.pick ?? 1;
    const vals = [0.5, 1, 2];
    const saved = done ? 40 : 14;
    const amts = vals.map((v, i) => ({ label: v.toFixed(2), on: i === pick ? 'true' : 'false', pick: () => this.setState({ pick: i }), bg: i === pick ? 'var(--brand-soft)' : 'var(--surface)', fg: i === pick ? 'var(--brand-ink)' : 'var(--text)', border: i === pick ? 'var(--brand)' : 'var(--border-strong)' }));
    const cur = 'goals';
    const nav = [['home','Home','i-home','/kid'],['chat','Bean','i-chat','/kid/chat'],['shop','Shop','i-store','/kid/shop'],['goals','Goals','i-target','/kid/goals'],['me','My jar','i-clock','/kid/activity']].map(([id, label, icon, href]) => ({ label, icon, href, cur: id === cur ? 'page' : 'false', fg: id === cur ? 'var(--brand-ink)' : 'var(--text-2)', bg: id === cur ? 'var(--brand-soft)' : 'transparent' }));
    return {
      theme: this.props.theme ?? 'light', done, amts, nav,
      pct: Math.round(saved / 40 * 100), pctW: Math.round(saved / 40 * 100) + '%',
      saved: saved + ' of 40', left: String(40 - saved),
      after: (4.5 - vals[pick]).toFixed(2), pickLabel: vals[pick].toFixed(2),
      add: () => this.setState({ done: true }), reset: () => this.setState({ done: false })
    };
  }
}

export default function ChildGoals(props) {
  const v = useDC(Logic, props);
  return (
    <>
      <div className="jb child" data-theme={v.theme} style={{ width: "100%", display: "flex", flexDirection: "column" }}>
        <header style={{ display: "flex", alignItems: "center", gap: "12px", padding: "16px clamp(16px, 3vw, 32px)", flexWrap: "wrap" }}>
          <h1 className="t-h2" style={{ marginRight: "auto" }}>
            Goals
          </h1>
          <span className="row" style={{ gap: "8px" }}>
            <span className="t-sm t-3">
              My jar
            </span>
            <span className="amt" style={{ fontSize: "22px" }}>
              4.50
              <span className="cur">
                CCD
              </span>
            </span>
            <span className="testnet">
              Testnet
            </span>
          </span>
        </header>
        <main style={{ flex: "1", padding: "0 clamp(16px, 3vw, 32px) 32px", display: "flex", flexWrap: "wrap", gap: "24px", alignItems: "flex-start" }}>
          {v.done ? (
            <>
              <section className="card col" style={{ flex: "1 1 100%", alignItems: "center", textAlign: "center", gap: "16px", padding: "40px 24px", borderRadius: "var(--r-xl)", background: "var(--pos-soft)", borderColor: "transparent", position: "relative", overflow: "hidden" }}>
                <svg viewBox="0 0 600 120" style={{ position: "absolute", inset: "0 0 auto 0", width: "100%", height: "120px" }} aria-hidden="true">
                  <ellipse cx="60" cy="30" rx="10" ry="6" fill="#7B5CF0" transform="rotate(-30 60 30)"></ellipse>
                  <ellipse cx="140" cy="70" rx="10" ry="6" fill="#F08A4B" transform="rotate(20 140 70)"></ellipse>
                  <ellipse cx="230" cy="24" rx="10" ry="6" fill="#E5566F" transform="rotate(40 230 24)"></ellipse>
                  <ellipse cx="380" cy="40" rx="10" ry="6" fill="#F2B84B" transform="rotate(-15 380 40)"></ellipse>
                  <ellipse cx="470" cy="80" rx="10" ry="6" fill="#4CA7E8" transform="rotate(30 470 80)"></ellipse>
                  <ellipse cx="545" cy="28" rx="10" ry="6" fill="#3DBE8B" transform="rotate(-40 545 28)"></ellipse>
                </svg>
                <span className="avatar xl av-grape">
                  <svg viewBox="0 -4 64 68" aria-hidden="true">
                    <path d="M33 9q2-7 7-8" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round"></path>
                    <circle cx="41" cy="1" r="3" fill="currentColor"></circle>
                    <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                    <circle cx="24" cy="31" r="3.2" fill="#1C1A2B"></circle>
                    <circle cx="40" cy="31" r="3.2" fill="#1C1A2B"></circle>
                    <path d="M25 39q7 8 14 0" stroke="#1C1A2B" strokeWidth="2.6" fill="#1C1A2B" strokeLinecap="round"></path>
                  </svg>
                </span>
                <h2 className="t-h1">
                  You did it, together!
                </h2>
                <p style={{ fontSize: "20px", maxWidth: "520px" }}>
                  The family saved 40 for the zoo trip. Robin will plan the day.
                </p>
                <span className="pill pill-active" style={{ height: "36px", fontSize: "16px" }}>
                  <span className="ic i-target" aria-hidden="true"></span>
                  Goal reached · 40 of 40
                </span>
                <button className="btn btn-secondary" onClick={v.reset}>
                  Back to goals
                </button>
              </section>
            </>
          ) : null}
          <section className="card col" style={{ flex: "999 1 460px", minWidth: "0", gap: "18px", borderWidth: "2px", borderRadius: "var(--r-xl)", padding: "28px" }}>
            <div className="row" style={{ gap: "16px" }}>
              <span style={{ width: "96px", height: "96px", borderRadius: "24px", background: "#DCF2E6", display: "grid", placeItems: "center", flex: "none" }}>
                <svg viewBox="0 0 160 120" width="80" aria-hidden="true">
                  <circle cx="122" cy="30" r="14" fill="#F2B84B"></circle>
                  <path d="M0 104 Q40 70 80 96 T160 90 V120 H0z" fill="#3DBE8B"></path>
                  <ellipse cx="96" cy="82" rx="22" ry="14" fill="#7B5CF0"></ellipse>
                  <circle cx="116" cy="72" r="9" fill="#7B5CF0"></circle>
                </svg>
              </span>
              <div className="col" style={{ gap: "4px" }}>
                <span className="t-sm t-3">
                  Family goal
                </span>
                <h2 className="t-h3">
                  Trip to the zoo
                </h2>
              </div>
            </div>
            <div className="col" style={{ gap: "8px" }}>
              <div className="progress" role="progressbar" aria-label="Zoo goal" aria-valuenow={v.pct} aria-valuemin="0" aria-valuemax="100">
                <span style={{ width: v.pctW }}></span>
              </div>
              <div className="row between" style={{ fontSize: "18px" }}>
                <strong>
                  {v.saved}
                  {" saved"}
                </strong>
                <span className="t-2">
                  {v.left}
                  {" to go"}
                </span>
              </div>
            </div>
            <div className="row wrap" style={{ gap: "10px" }}>
              <span className="row" style={{ gap: "6px", fontSize: "15px" }}>
                <span className="avatar sm av-tangerine">
                  <svg viewBox="0 0 64 64" aria-hidden="true">
                    <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                  </svg>
                </span>
                You 4
              </span>
              <span className="row" style={{ gap: "6px", fontSize: "15px" }}>
                <span className="avatar sm av-sky">
                  <svg viewBox="0 0 64 64" aria-hidden="true">
                    <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                  </svg>
                </span>
                Leo 2
              </span>
              <span className="row" style={{ gap: "6px", fontSize: "15px" }}>
                <span className="avatar sm" style={{ "--av-bg": "var(--surface-3)", color: "var(--text)", fontWeight: "700", fontSize: "13px" }}>
                  R
                </span>
                Robin 8
              </span>
            </div>
            <hr className="divider" />
            <h3 className="t-h4" style={{ fontSize: "20px" }}>
              Add from my jar
            </h3>
            <div className="row wrap" style={{ gap: "10px" }} role="group" aria-label="How much to add">
              {(v.amts ?? []).map((a, i0) => (
                <Fragment key={i0}>
                  <button type="button" className="btn" aria-pressed={a.on} onClick={a.pick} style={{ minWidth: "96px", background: a.bg, color: a.fg, border: `2px solid ${a.border}` }}>
                    {"+ "}
                    {a.label}
                  </button>
                </Fragment>
              ))}
            </div>
            <p className="t-2" style={{ fontSize: "16px" }}>
              {"Your jar will have "}
              <strong>
                {v.after}
              </strong>
              {" left. Money in a goal stays there until the family uses it."}
            </p>
            <button className="btn btn-primary" onClick={v.add} style={{ alignSelf: "flex-start", minWidth: "220px" }}>
              <span className="ic i-target" aria-hidden="true"></span>
              {"Add "}
              {v.pickLabel}
              {" to the zoo"}
            </button>
          </section>
          <section className="card col" style={{ flex: "1 1 300px", gap: "14px", borderWidth: "2px", borderRadius: "var(--r-xl)" }}>
            <span className="t-sm t-3">
              My own goal
            </span>
            <div className="row" style={{ gap: "12px" }}>
              <span style={{ width: "56px", height: "56px", borderRadius: "16px", background: "#FFE7D7", display: "grid", placeItems: "center" }}>
                <span className="ic i-gift lg" aria-hidden="true" style={{ color: "#9E4116" }}></span>
              </span>
              <h2 className="t-h4" style={{ fontSize: "20px" }}>
                Game console
              </h2>
            </div>
            <div className="progress" role="progressbar" aria-label="Game console goal" aria-valuenow="4" aria-valuemin="0" aria-valuemax="100">
              <span style={{ width: "4%" }}></span>
            </div>
            <span className="t-2" style={{ fontSize: "16px" }}>
              2 of 50 · a long one, and that’s okay
            </span>
            <button className="btn btn-secondary btn-sm" style={{ alignSelf: "flex-start" }}>
              Add
            </button>
          </section>
        </main>
        <nav aria-label="Main" style={{ position: "sticky", bottom: "0", display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: "6px", padding: "10px 16px 14px", background: "var(--surface)", borderTop: "2px solid var(--border)" }}>
          {(v.nav ?? []).map((t, i0) => (
            <Fragment key={i0}>
              <Link href={t.href} aria-current={t.cur} style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "4px", minHeight: "60px", borderRadius: "18px", textDecoration: "none", fontWeight: "600", fontSize: "14px", color: t.fg, background: t.bg }}>
                <span className={`ic ${t.icon} lg`} aria-hidden="true"></span>
                {t.label}
              </Link>
            </Fragment>
          ))}
        </nav>
      </div>
    </>
  );
}
