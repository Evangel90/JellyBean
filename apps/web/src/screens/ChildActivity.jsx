'use client';
// GENERATED from design/ChildActivity.dc.html. Remove this line once you edit the file by hand, so a re-import leaves it alone.
import Link from 'next/link';
import { Fragment } from 'react';
import { DCLogic, useDC } from '@/lib/dc';

class Logic extends DCLogic {
  renderVals() {
    const R = (ico, icon, what, sub, amt, cls) => ({ ico, icon, what, sub, amt, cls });
    const days = [
      { day: 'Today', rows: [
        R('no', 'i-info', 'Shop said no: Game console', 'It costs more than 2 at a time', '—', ''),
        R('no', 'i-info', 'Shop said no: Space game', 'It is for ages 13 and up', '—', ''),
        R('out', 'i-bag', 'Bought a story book', 'Family shop', '−1.00', ''),
        R('in', 'i-gift', 'Lesson reward', 'Needs and wants', '+0.50', 'pos'),
        R('goal', 'i-target', 'Saved for the zoo', 'Family goal', '1.00', '')
      ]},
      { day: 'Monday', rows: [
        R('in', 'i-calendar', 'Allowance', 'From Robin', '+5.00', 'pos'),
        R('no', 'i-pause', 'Shop said no: Stickers', 'Bean was resting (paused)', '—', '')
      ]}
    ];
    const cur = 'me';
    const nav = [['home','Home','i-home','/kid'],['chat','Bean','i-chat','/kid/chat'],['shop','Shop','i-store','/kid/shop'],['goals','Goals','i-target','/kid/goals'],['me','My jar','i-clock','/kid/activity']].map(([id, label, icon, href]) => ({ label, icon, href, cur: id === cur ? 'page' : 'false', fg: id === cur ? 'var(--brand-ink)' : 'var(--text-2)', bg: id === cur ? 'var(--brand-soft)' : 'transparent' }));
    return { theme: this.props.theme ?? 'light', days, nav };
  }
}

export default function ChildActivity(props) {
  const v = useDC(Logic, props);
  return (
    <>
      <div className="jb child" data-theme={v.theme} style={{ width: "100%", display: "flex", flexDirection: "column" }}>
        <header style={{ display: "flex", alignItems: "center", gap: "12px", padding: "16px clamp(16px, 3vw, 32px)", flexWrap: "wrap" }}>
          <h1 className="t-h2" style={{ marginRight: "auto" }}>
            My jar story
          </h1>
          <span className="testnet">
            Testnet
          </span>
        </header>
        <main style={{ flex: "1", padding: "0 clamp(16px, 3vw, 32px) 32px", display: "flex", flexDirection: "column", gap: "20px", maxWidth: "980px", width: "100%", margin: "0 auto" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "12px" }}>
            <div className="card col" style={{ gap: "4px", borderWidth: "2px", background: "var(--pos-soft)", borderColor: "transparent" }}>
              <span className="row" style={{ gap: "6px", fontWeight: "600" }}>
                <span className="ic i-gift" aria-hidden="true" style={{ color: "var(--pos)" }}></span>
                Earned
              </span>
              <span className="amt" style={{ fontSize: "28px", color: "var(--pos)" }}>
                +5.50
              </span>
            </div>
            <div className="card col" style={{ gap: "4px", borderWidth: "2px", background: "var(--brand-soft)", borderColor: "transparent" }}>
              <span className="row" style={{ gap: "6px", fontWeight: "600" }}>
                <span className="ic i-target" aria-hidden="true" style={{ color: "var(--brand-ink)" }}></span>
                Saved
              </span>
              <span className="amt" style={{ fontSize: "28px" }}>
                1.00
              </span>
            </div>
            <div className="card col" style={{ gap: "4px", borderWidth: "2px" }}>
              <span className="row" style={{ gap: "6px", fontWeight: "600" }}>
                <span className="ic i-bag" aria-hidden="true" style={{ color: "var(--text-2)" }}></span>
                Spent
              </span>
              <span className="amt" style={{ fontSize: "28px" }}>
                1.00
              </span>
            </div>
            <div className="card col" style={{ gap: "4px", borderWidth: "2px" }}>
              <span className="row" style={{ gap: "6px", fontWeight: "600" }}>
                <span className="ic i-info" aria-hidden="true" style={{ color: "var(--warn)" }}></span>
                Shop said no
              </span>
              <span className="amt" style={{ fontSize: "28px" }}>
                3
              </span>
            </div>
          </div>
          <p className="t-3" style={{ fontSize: "15px" }}>
            This week · amounts in CCD
          </p>
          {(v.days ?? []).map((d, i0) => (
            <Fragment key={i0}>
              <section className="col" style={{ gap: "10px" }}>
                <h2 className="t-h4" style={{ fontSize: "20px" }}>
                  {d.day}
                </h2>
                <div className="card" style={{ padding: "4px 20px", borderWidth: "2px", borderRadius: "var(--r-lg)" }}>
                  {(d.rows ?? []).map((r, i1) => (
                    <Fragment key={i1}>
                      <div className="row" style={{ gap: "14px", padding: "14px 0", borderBottom: "1px solid var(--border)" }}>
                        <span className={`tl-ico ${r.ico}`} style={{ width: "48px", height: "48px", borderRadius: "16px" }}>
                          <span className={`ic ${r.icon} lg`} aria-hidden="true"></span>
                        </span>
                        <div className="grow col" style={{ gap: "2px" }}>
                          <strong>
                            {r.what}
                          </strong>
                          <span className="t-sm t-2">
                            {r.sub}
                          </span>
                        </div>
                        <span className={`amt ${r.cls}`} style={{ fontSize: "20px" }}>
                          {r.amt}
                        </span>
                      </div>
                    </Fragment>
                  ))}
                </div>
              </section>
            </Fragment>
          ))}
          <div className="card col" style={{ alignItems: "center", textAlign: "center", gap: "10px", borderStyle: "dashed", borderWidth: "2px", padding: "28px" }}>
            <span className="t-label" style={{ fontSize: "12px" }}>
              Empty state
            </span>
            <span className="avatar lg av-grape">
              <svg viewBox="0 0 64 64" aria-hidden="true">
                <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                <circle cx="26" cy="32" r="3.2" fill="#1C1A2B"></circle>
                <circle cx="40" cy="32" r="3.2" fill="#1C1A2B"></circle>
                <path d="M28 41q5 4 10 0" stroke="#1C1A2B" strokeWidth="2.6" fill="none" strokeLinecap="round"></path>
              </svg>
            </span>
            <strong style={{ fontSize: "20px" }}>
              Nothing here yet
            </strong>
            <p className="t-2" style={{ fontSize: "16px" }}>
              Finish a lesson to earn your first beans.
            </p>
            <Link className="btn btn-primary btn-sm" href="/kid/lesson">
              Start a lesson
            </Link>
          </div>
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
