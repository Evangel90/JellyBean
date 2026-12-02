'use client';
// GENERATED from design/ChildHome.dc.html. Remove this line once you edit the file by hand, so a re-import leaves it alone.
import Link from 'next/link';
import { Fragment } from 'react';
import { DCLogic, useDC } from '@/lib/dc';

class Logic extends DCLogic {
  renderVals() {
    const cur = 'home';
    const tabs = [['home','Home','i-home','/kid'],['chat','Bean','i-chat','/kid/chat'],['shop','Shop','i-store','/kid/shop'],['goals','Goals','i-target','/kid/goals'],['me','My jar','i-clock','/kid/activity']].map(([id, label, icon, href]) => ({ label, icon, href, cur: id === cur ? 'page' : 'false', fg: id === cur ? 'var(--brand-ink)' : 'var(--text-2)', bg: id === cur ? 'var(--brand-soft)' : 'transparent' }));
    return { theme: this.props.theme ?? 'light', tabs };
  }
}

export default function ChildHome(props) {
  const v = useDC(Logic, props);
  return (
    <>
      <div className="jb child" data-theme={v.theme} style={{ width: "100%", display: "flex", flexDirection: "column" }}>
        <header style={{ display: "flex", alignItems: "center", gap: "12px", padding: "16px clamp(16px, 3vw, 32px)" }}>
          <span className="avatar av-tangerine">
            <svg viewBox="0 0 64 64" aria-hidden="true">
              <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
              <circle cx="26" cy="32" r="3.2" fill="#1C1A2B"></circle>
              <circle cx="40" cy="32" r="3.2" fill="#1C1A2B"></circle>
              <path d="M28 41q5 4 10 0" stroke="#1C1A2B" strokeWidth="2.6" fill="none" strokeLinecap="round"></path>
            </svg>
          </span>
          <strong style={{ fontSize: "20px" }}>
            Hi, Maya!
          </strong>
          <span className="testnet" style={{ marginLeft: "auto" }}>
            Testnet
          </span>
        </header>
        <main style={{ flex: "1", padding: "8px clamp(16px, 3vw, 32px) 32px", display: "flex", flexWrap: "wrap", gap: "24px", alignItems: "flex-start" }}>
          <section className="card" style={{ flex: "1 1 380px", minWidth: "0", borderRadius: "var(--r-xl)", borderWidth: "2px", padding: "28px", display: "flex", flexDirection: "column", gap: "20px" }}>
            <div className="row" style={{ gap: "14px", alignItems: "flex-start" }}>
              <span className="avatar xl av-grape" style={{ flex: "none" }}>
                <svg viewBox="0 -4 64 68" aria-hidden="true">
                  <path d="M33 9q2-7 7-8" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round"></path>
                  <circle cx="41" cy="1" r="3" fill="currentColor"></circle>
                  <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                  <circle cx="26" cy="32" r="3.2" fill="#1C1A2B"></circle>
                  <circle cx="40" cy="32" r="3.2" fill="#1C1A2B"></circle>
                  <path d="M28 41q5 4 10 0" stroke="#1C1A2B" strokeWidth="2.6" fill="none" strokeLinecap="round"></path>
                </svg>
              </span>
              <div className="bubble agent" style={{ maxWidth: "none" }}>
                You finished “Needs and wants”. Half a bean jumped into your jar!
              </div>
            </div>
            <div className="row wrap" style={{ gap: "24px", justifyContent: "center" }}>
              <div className="jar" style={{ width: "190px" }} role="img" aria-label="Bean jar, 4.50 CCD">
                <svg viewBox="0 0 180 240" aria-hidden="true">
                  <rect x="42" y="6" width="96" height="24" rx="8" fill="#E0662A"></rect>
                  <path d="M36 34h108q12 0 12 12v4q12 6 12 22v132q0 28-28 28H40q-28 0-28-28V72q0-16 12-22v-4q0-12 12-12z" fill="var(--glass)" stroke="var(--glass-edge)" strokeWidth="3"></path>
                  <ellipse cx="44" cy="212" rx="15" ry="10" fill="#7B5CF0" transform="rotate(-20 44 212)"></ellipse>
                  <ellipse cx="76" cy="216" rx="15" ry="10" fill="#F08A4B" transform="rotate(15 76 216)"></ellipse>
                  <ellipse cx="108" cy="213" rx="15" ry="10" fill="#3DBE8B" transform="rotate(-10 108 213)"></ellipse>
                  <ellipse cx="140" cy="210" rx="15" ry="10" fill="#E5566F" transform="rotate(25 140 210)"></ellipse>
                  <ellipse cx="58" cy="194" rx="15" ry="10" fill="#F2B84B" transform="rotate(30 58 194)"></ellipse>
                  <ellipse cx="92" cy="195" rx="15" ry="10" fill="#4CA7E8" transform="rotate(-25 92 195)"></ellipse>
                  <ellipse cx="126" cy="192" rx="15" ry="10" fill="#7B5CF0" transform="rotate(10 126 192)"></ellipse>
                  <ellipse cx="38" cy="182" rx="14" ry="9" fill="#3DBE8B" transform="rotate(-40 38 182)"></ellipse>
                  <ellipse cx="148" cy="180" rx="14" ry="9" fill="#F08A4B" transform="rotate(35 148 180)"></ellipse>
                  <ellipse cx="74" cy="175" rx="15" ry="10" fill="#E5566F" transform="rotate(5 74 175)"></ellipse>
                  <ellipse cx="108" cy="174" rx="15" ry="10" fill="#F2B84B" transform="rotate(-30 108 174)"></ellipse>
                  <ellipse cx="90" cy="150" rx="15" ry="10" fill="#3DBE8B" transform="rotate(20 90 150)"></ellipse>
                  <path d="M30 80q-4 40 0 80" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity=".5" fill="none"></path>
                </svg>
              </div>
              <div className="col" style={{ gap: "8px", justifyContent: "center" }}>
                <span className="t-label" style={{ fontSize: "13px" }}>
                  In my jar
                </span>
                <span className="amt xl" style={{ fontSize: "56px" }}>
                  4.50
                  <span className="cur">
                    CCD
                  </span>
                </span>
                <span className="row" style={{ gap: "8px", fontSize: "16px" }}>
                  <span className="ic i-calendar" aria-hidden="true" style={{ color: "var(--accent-ink)" }}></span>
                  5 more on Monday
                </span>
              </div>
            </div>
          </section>
          <div className="col" style={{ flex: "1 1 360px", minWidth: "0", gap: "20px" }}>
            <section className="col" style={{ gap: "12px" }}>
              <h2 className="t-h3">
                Lessons to do
              </h2>
              <Link className="lesson" href="/kid/lesson" style={{ textDecoration: "none", color: "inherit" }}>
                <span className="art" style={{ background: "var(--brand-soft)", color: "var(--brand-ink)" }}>
                  <span className="ic i-target lg" aria-hidden="true"></span>
                </span>
                <div className="grow">
                  <strong>
                    Saving for later
                  </strong>
                  <div className="t-sm t-3">
                    5 steps · earn 0.50
                  </div>
                </div>
                <span className="ic i-chevron lg" aria-hidden="true"></span>
              </Link>
              <Link className="lesson" href="/kid/lesson" style={{ textDecoration: "none", color: "inherit" }}>
                <span className="art" style={{ background: "var(--accent-soft)", color: "var(--accent-ink)" }}>
                  <span className="ic i-gift lg" aria-hidden="true"></span>
                </span>
                <div className="grow">
                  <strong>
                    Earning
                  </strong>
                  <div className="t-sm t-3">
                    4 steps · earn 0.50
                  </div>
                </div>
                <span className="ic i-chevron lg" aria-hidden="true"></span>
              </Link>
            </section>
            <section className="card col" style={{ gap: "12px", borderWidth: "2px", borderRadius: "var(--r-lg)" }}>
              <div className="row between">
                <h2 className="t-h4" style={{ fontSize: "20px" }}>
                  Family trip to the zoo
                </h2>
                <Link href="/kid/goals" className="t-sm" style={{ fontWeight: "600" }}>
                  Add
                </Link>
              </div>
              <div className="progress" role="progressbar" aria-label="Zoo goal" aria-valuenow="35" aria-valuemin="0" aria-valuemax="100">
                <span style={{ width: "35%" }}></span>
              </div>
              <span className="t-sm t-2">
                14 of 40 · you added 4
              </span>
            </section>
            <div className="row wrap" style={{ gap: "12px" }}>
              <Link className="btn btn-primary" href="/kid/chat" style={{ flex: "1" }}>
                <span className="ic i-chat" aria-hidden="true"></span>
                Talk to Bean
              </Link>
              <Link className="btn btn-secondary" href="/kid/shop" style={{ flex: "1" }}>
                <span className="ic i-store" aria-hidden="true"></span>
                Shop
              </Link>
            </div>
          </div>
        </main>
        <nav aria-label="Main" style={{ position: "sticky", bottom: "0", display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: "6px", padding: "10px 16px 14px", background: "var(--surface)", borderTop: "2px solid var(--border)" }}>
          {(v.tabs ?? []).map((t, i0) => (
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
