'use client';
// GENERATED from design/Main.dc.html. Remove this line once you edit the file by hand, so a re-import leaves it alone.
import { Fragment } from 'react';
import { DCLogic, useDC } from '@/lib/dc';

class Logic extends DCLogic {
  renderVals() {
    const L = [["--bg","#F6F5F1"],["--surface","#FFFFFF"],["--surface-2","#F0EEE8"],["--border","#DEDAD0"],["--text","#1C1A2B"],["--text-2","#4B485C"],["--text-3","#625F75"],["--brand","#5236C8"],["--brand-soft","#ECE8FB"],["--accent","#E0662A"],["--pos","#12704F"],["--pos-soft","#DCF2E6"],["--warn","#8A5300"],["--warn-soft","#FCEFCC"],["--neg","#AF2440"],["--neg-soft","#FBE3E7"]];
    const D = [["--bg","#100F18"],["--surface","#1A1926"],["--surface-2","#22212F"],["--border","#33324A"],["--text","#F2F0F8"],["--text-2","#C4C1D4"],["--text-3","#A19EB6"],["--brand","#A796FF"],["--brand-soft","#28224B"],["--accent","#F59A62"],["--pos","#62D6A5"],["--pos-soft","#11332A"],["--warn","#F2C15A"],["--warn-soft","#382A0B"],["--neg","#FF8FA3"],["--neg-soft","#41141F"]];
    const m = (a) => a.map(([name, hex]) => ({ name, hex }));
    return {
      theme: this.props.theme ?? 'light',
      light: m(L), dark: m(D),
      beans: m([["grape","#7B5CF0"],["tangerine","#F08A4B"],["mint","#3DBE8B"],["cherry","#E5566F"],["honey","#F2B84B"],["sky","#4CA7E8"]]),
      childc: m([["--bg","#FFF7EC"],["--surface-2","#FFF0DC"],["--surface-3","#FBE4C8"],["--border","#F0DFC6"]]),
      space: [["--s-1","4px"],["--s-2","8px"],["--s-3","12px"],["--s-4","16px"],["--s-5","20px"],["--s-6","24px"],["--s-8","32px"],["--s-10","40px"],["--s-12","48px"],["--s-16","64px"]].map(([n, px]) => ({ n, px })),
      radius: [["--r-sm","6px","12px"],["--r-md","10px","18px"],["--r-lg","14px","24px"],["--r-xl","20px","32px"],["--r-pill","999px","999px"]].map(([n, p, c]) => ({ n, p, c })),
      motion: [["--dur-1","120ms","Press, hover, toggles"],["--dur-2","200ms","Pills, switches, row expand"],["--dur-3","320ms","Dialogs, sheets, page"],["--dur-4","560ms","Jar fill, reward moment (child only)"],["--ease-out","cubic-bezier(.2,.8,.2,1)","Default for everything entering"],["--ease-in-out","cubic-bezier(.65,0,.35,1)","Progress and steppers"],["--ease-spring","cubic-bezier(.34,1.56,.64,1)","Beans dropping in the jar — earning only"]].map(([n, v, use]) => ({ n, v, use }))
    };
  }
}

export default function Main(props) {
  const v = useDC(Logic, props);
  return (
    <>
      <div className="jb" data-theme={v.theme} style={{ width: "1440px", minHeight: "2200px", padding: "72px 80px", display: "flex", flexDirection: "column", gap: "64px" }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: "32px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "14px", maxWidth: "760px" }}>
            <div className="logo">
              <span className="avatar av-grape" style={{ width: "40px", height: "40px" }}>
                <svg viewBox="0 0 64 64" aria-hidden="true">
                  <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                  <circle cx="26" cy="32" r="3.2" fill="#1C1A2B"></circle>
                  <circle cx="40" cy="32" r="3.2" fill="#1C1A2B"></circle>
                  <path d="M28 41q5 4 10 0" stroke="#1C1A2B" strokeWidth="2.6" fill="none" strokeLinecap="round"></path>
                </svg>
              </span>
              JellyBean
            </div>
            <h1 className="t-display">
              Foundations
            </h1>
            <p className="t-lead">
              {"One family, two voices. Parent mode is calm, dense and bank-like. Child mode is warm, round and roomy. Both read the same CSS variables on "}
              <span className="t-mono">
                .jb
              </span>
              {"; "}
              <span className="t-mono">
                .jb.child
              </span>
              {" and "}
              <span className="t-mono">
                [data-theme="dark"]
              </span>
              {" only reassign them."}
            </p>
          </div>
          <div className="col" style={{ gap: "8px", alignItems: "flex-end" }}>
            <span className="t-label">
              Tokens ship as
            </span>
            <span className="hash">
              jellybean.css · :root vars → Next.js globals
            </span>
          </div>
        </header>
        <section style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          <div className="section-head">
            <h2 className="t-h2">
              Colour
            </h2>
            <p className="t-2 t-sm">
              Every text pair passes WCAG AA (4.5:1). Status always pairs colour with an icon and a word.
            </p>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "24px" }}>
            <div className="card" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div className="row between">
                <h3 className="t-h4">
                  Light
                </h3>
                <span className="t-xs t-3">
                  default
                </span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "12px" }}>
                {(v.light ?? []).map((c, i0) => (
                  <Fragment key={i0}>
                    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                      <div style={{ height: "56px", borderRadius: "10px", border: "1px solid rgba(0,0,0,.08)", background: c.hex }}></div>
                      <span className="t-mono t-xs" style={{ fontWeight: "500" }}>
                        {c.name}
                      </span>
                      <span className="t-mono t-xs t-3">
                        {c.hex}
                      </span>
                    </div>
                  </Fragment>
                ))}
              </div>
            </div>
            <div className="card" style={{ display: "flex", flexDirection: "column", gap: "16px", background: "#1A1926", borderColor: "#33324A", color: "#F2F0F8" }}>
              <div className="row between">
                <h3 className="t-h4">
                  Dark
                </h3>
                <span className="t-xs" style={{ color: "#A19EB6" }}>
                  [data-theme="dark"]
                </span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "12px" }}>
                {(v.dark ?? []).map((c, i0) => (
                  <Fragment key={i0}>
                    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                      <div style={{ height: "56px", borderRadius: "10px", border: "1px solid rgba(255,255,255,.1)", background: c.hex }}></div>
                      <span className="t-mono t-xs" style={{ fontWeight: "500" }}>
                        {c.name}
                      </span>
                      <span className="t-mono t-xs" style={{ color: "#A19EB6" }}>
                        {c.hex}
                      </span>
                    </div>
                  </Fragment>
                ))}
              </div>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: "24px" }}>
            <div className="card" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <h3 className="t-h4">
                {"Bean palette "}
                <span className="t-sm t-3" style={{ fontWeight: "500" }}>
                  · avatars, jar, illustration only — never status, never text
                </span>
              </h3>
              <div style={{ display: "flex", gap: "14px", flexWrap: "wrap" }}>
                {(v.beans ?? []).map((b, i0) => (
                  <Fragment key={i0}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px", width: "92px" }}>
                      <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
                        <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill={b.hex}></path>
                        <ellipse cx="22" cy="20" rx="7" ry="3.5" fill="#fff" opacity=".35" transform="rotate(-30 22 20)"></ellipse>
                      </svg>
                      <span className="t-mono t-xs">
                        {b.name}
                      </span>
                      <span className="t-mono t-xs t-3">
                        {b.hex}
                      </span>
                    </div>
                  </Fragment>
                ))}
              </div>
            </div>
            <div className="card" style={{ display: "flex", flexDirection: "column", gap: "14px", background: "#FFF7EC", borderColor: "#F0DFC6" }}>
              <h3 className="t-h4">
                {"Child surfaces "}
                <span className="t-sm t-3" style={{ fontWeight: "500" }}>
                  · .jb.child
                </span>
              </h3>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "12px" }}>
                {(v.childc ?? []).map((c, i0) => (
                  <Fragment key={i0}>
                    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                      <div style={{ height: "56px", borderRadius: "18px", border: "1px solid rgba(0,0,0,.08)", background: c.hex }}></div>
                      <span className="t-mono t-xs">
                        {c.name}
                      </span>
                      <span className="t-mono t-xs t-3">
                        {c.hex}
                      </span>
                    </div>
                  </Fragment>
                ))}
              </div>
            </div>
          </div>
        </section>
        <section style={{ display: "grid", gridTemplateColumns: "1.25fr 1fr", gap: "24px" }}>
          <div className="card" style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            <div className="row between">
              <h2 className="t-h3">
                Type — parent
              </h2>
              <span className="t-xs t-3">
                Bricolage Grotesque · Figtree · JetBrains Mono
              </span>
            </div>
            <div className="row" style={{ gap: "24px", alignItems: "baseline" }}>
              <span className="t-mono t-xs t-3" style={{ width: "120px" }}>
                display 60/1.02
              </span>
              <span className="t-display" style={{ fontSize: "60px" }}>
                Pocket money, grown up
              </span>
            </div>
            <div className="row" style={{ gap: "24px", alignItems: "baseline" }}>
              <span className="t-mono t-xs t-3" style={{ width: "120px" }}>
                h1 44
              </span>
              <span className="t-h1">
                Family home
              </span>
            </div>
            <div className="row" style={{ gap: "24px", alignItems: "baseline" }}>
              <span className="t-mono t-xs t-3" style={{ width: "120px" }}>
                h2 32
              </span>
              <span className="t-h2">
                Agent rules
              </span>
            </div>
            <div className="row" style={{ gap: "24px", alignItems: "baseline" }}>
              <span className="t-mono t-xs t-3" style={{ width: "120px" }}>
                h3 24
              </span>
              <span className="t-h3">
                Shared goals
              </span>
            </div>
            <div className="row" style={{ gap: "24px", alignItems: "baseline" }}>
              <span className="t-mono t-xs t-3" style={{ width: "120px" }}>
                h4 17/650
              </span>
              <span className="t-h4">
                Limit per purchase
              </span>
            </div>
            <div className="row" style={{ gap: "24px", alignItems: "baseline" }}>
              <span className="t-mono t-xs t-3" style={{ width: "120px" }}>
                body 15/1.5
              </span>
              <span>
                Every payment and refusal is written on chain. You see it all here.
              </span>
            </div>
            <div className="row" style={{ gap: "24px", alignItems: "baseline" }}>
              <span className="t-mono t-xs t-3" style={{ width: "120px" }}>
                sm 13.5
              </span>
              <span className="t-sm t-2">
                Signed in your Concordium wallet · 2 min ago
              </span>
            </div>
            <div className="row" style={{ gap: "24px", alignItems: "baseline" }}>
              <span className="t-mono t-xs t-3" style={{ width: "120px" }}>
                label 12 caps
              </span>
              <span className="t-label">
                Treasury balance
              </span>
            </div>
            <div className="row" style={{ gap: "24px", alignItems: "baseline" }}>
              <span className="t-mono t-xs t-3" style={{ width: "120px" }}>
                mono 12
              </span>
              <span className="hash">
                {"JyP9Vd…gAatVwM3 "}
                <span className="ic i-copy" aria-hidden="true"></span>
              </span>
            </div>
            <div className="row" style={{ gap: "24px", alignItems: "baseline" }}>
              <span className="t-mono t-xs t-3" style={{ width: "120px" }}>
                amount
              </span>
              <span className="amt xl">
                12.50
                <span className="cur">
                  CCD
                </span>
              </span>
              <span className="testnet">
                Testnet
              </span>
            </div>
          </div>
          <div className="jb child" data-theme={v.theme} style={{ borderRadius: "32px", padding: "28px", display: "flex", flexDirection: "column", gap: "18px", border: "1px solid var(--border)" }}>
            <div className="row between">
              <h2 className="t-h3" style={{ fontFamily: "var(--font-display)" }}>
                Type — child
              </h2>
              <span className="t-xs t-3" style={{ fontSize: "12px" }}>
                Lexend for reading · age ~8
              </span>
            </div>
            <span className="t-mono t-3" style={{ fontSize: "12px" }}>
              h1 48 · Bricolage
            </span>
            <span className="t-h1">
              You saved 3 beans!
            </span>
            <span className="t-mono t-3" style={{ fontSize: "12px" }}>
              h3 30
            </span>
            <span className="t-h3">
              Needs and wants
            </span>
            <span className="t-mono t-3" style={{ fontSize: "12px" }}>
              body 18/1.5 · Lexend
            </span>
            <p>
              A need is something you must have. A want is something nice to have.
            </p>
            <span className="t-mono t-3" style={{ fontSize: "12px" }}>
              small 15
            </span>
            <p className="t-sm t-2">
              Ask Bean to help you pick.
            </p>
            <div className="well" style={{ fontSize: "15px" }}>
              Rules: sentences under 12 words. One idea per card. No “hurry”, no countdowns, no streak loss.
            </div>
          </div>
        </section>
        <section style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "24px" }}>
          <div className="card" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <h2 className="t-h4">
              {"Spacing "}
              <span className="t-sm t-3" style={{ fontWeight: "500" }}>
                · 4px base
              </span>
            </h2>
            {(v.space ?? []).map((s, i0) => (
              <Fragment key={i0}>
                <div className="row" style={{ gap: "12px" }}>
                  <span className="t-mono t-xs t-3" style={{ width: "56px" }}>
                    {s.n}
                  </span>
                  <span style={{ height: "12px", borderRadius: "3px", background: "var(--brand)", width: s.px }}></span>
                  <span className="t-mono t-xs">
                    {s.px}
                  </span>
                </div>
              </Fragment>
            ))}
          </div>
          <div className="card" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <h2 className="t-h4">
              Radius
            </h2>
            <div style={{ display: "grid", gridTemplateColumns: "80px 1fr 1fr", gap: "10px 12px", alignItems: "center" }}>
              <span className="t-label">
                token
              </span>
              <span className="t-label">
                parent
              </span>
              <span className="t-label">
                child
              </span>
              {(v.radius ?? []).map((r, i0) => (
                <Fragment key={i0}>
                  <span className="t-mono t-xs">
                    {r.n}
                  </span>
                  <div className="row" style={{ gap: "8px" }}>
                    <span style={{ width: "44px", height: "44px", background: "var(--brand-soft)", border: "2px solid var(--brand)", borderRadius: r.p }}></span>
                    <span className="t-mono t-xs t-3">
                      {r.p}
                    </span>
                  </div>
                  <div className="row" style={{ gap: "8px" }}>
                    <span style={{ width: "44px", height: "44px", background: "#FDEBDF", border: "2px solid #E0662A", borderRadius: r.c }}></span>
                    <span className="t-mono t-xs t-3">
                      {r.c}
                    </span>
                  </div>
                </Fragment>
              ))}
            </div>
          </div>
          <div className="card" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <h2 className="t-h4">
              Motion
            </h2>
            {(v.motion ?? []).map((m, i0) => (
              <Fragment key={i0}>
                <div style={{ display: "flex", flexDirection: "column", gap: "2px", paddingBottom: "10px", borderBottom: "1px solid var(--border)" }}>
                  <div className="row between">
                    <span className="t-mono t-xs" style={{ fontWeight: "500" }}>
                      {m.n}
                    </span>
                    <span className="t-mono t-xs t-3">
                      {m.v}
                    </span>
                  </div>
                  <span className="t-xs t-2">
                    {m.use}
                  </span>
                </div>
              </Fragment>
            ))}
            <p className="t-xs t-3">
              prefers-reduced-motion turns every animation off; celebrations become a still frame.
            </p>
          </div>
        </section>
        <section style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "24px" }}>
          <div className="card" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <span className="pill pill-verified" style={{ alignSelf: "flex-start" }}>
              <span className="ic i-shield" aria-hidden="true"></span>
              Parent voice
            </span>
            <h3 className="t-h4">
              Like a good bank
            </h3>
            <p className="t-sm t-2">
              Plain words first, chain details second. Hashes are shortened, copyable and linked to the explorer — never the headline. Amounts right-aligned, tabular figures.
            </p>
          </div>
          <div className="card" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <span className="pill pill-active" style={{ alignSelf: "flex-start" }}>
              <span className="ic i-check" aria-hidden="true"></span>
              Child voice
            </span>
            <h3 className="t-h4">
              Celebrate earning and saving
            </h3>
            <p className="t-sm t-2">
              Rewards and goals get motion and colour. Spending is neutral: a receipt, never confetti. No streaks, timers, scarcity or “last chance”. Refusals are kind and explain the rule.
            </p>
          </div>
          <div className="card" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <span className="pill pill-unverified" style={{ alignSelf: "flex-start" }}>
              <span className="ic i-lock" aria-hidden="true"></span>
              Privacy
            </span>
            <h3 className="t-h4">
              A child is a first name, a bean and an age band
            </h3>
            <p className="t-sm t-2">
              No photos, birthdates, surnames or places anywhere. Public pages show badge facts only: active, verified adult, age band, limit.
            </p>
          </div>
        </section>
      </div>
    </>
  );
}
