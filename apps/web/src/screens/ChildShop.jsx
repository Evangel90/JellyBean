'use client';
// GENERATED from design/ChildShop.dc.html. Remove this line once you edit the file by hand, so a re-import leaves it alone.
import Link from 'next/link';
import { Fragment } from 'react';
import { DCLogic, useDC } from '@/lib/dc';

class Logic extends DCLogic {
  renderVals() {
    const shop = (this.state && this.state.shop) || 'family';
    const ok = { whyIcon: 'i-check', why: 'You can buy this', whyColor: 'var(--pos)', can: true, goal: false, lock: '', ageCls: '' };
    const F = [
      { name: 'Story book', price: '1.00', age: '6+', icon: 'i-book', bg: '#E9E3FF', fg: '#5236C8', ...ok },
      { name: 'Stickers', price: '0.50', age: '6+', icon: 'i-gift', bg: '#FCEFCC', fg: '#8A5300', ...ok },
      { name: 'Pick Friday’s film', price: '1.00', age: '6+', icon: 'i-target', bg: '#DCF2E6', fg: '#12704F', ...ok },
      { name: 'Space game', price: '1.50', age: '13+', icon: 'i-play', bg: '#DCEEFC', fg: '#1D5CB4', whyIcon: 'i-lock', why: 'For ages 13 and up', whyColor: 'var(--text-2)', can: false, goal: false, lock: 'locked', ageCls: 'blocked' },
      { name: 'Game console', price: '50.00', age: '6+', icon: 'i-gift', bg: '#FFE7D7', fg: '#9E4116', whyIcon: 'i-info', why: 'More than 2 at a time', whyColor: 'var(--text-2)', can: false, goal: true, lock: 'locked', ageCls: '' }
    ];
    const P = [
      { name: 'Kite kit', price: '1.80', age: '6+', icon: 'i-play', bg: '#DCEEFC', fg: '#1D5CB4', ...ok },
      { name: 'Comic pack', price: '2.00', age: '8+', icon: 'i-book', bg: '#FBE3E7', fg: '#AF2440', ...ok },
      { name: 'Puzzle box', price: '3.00', age: '8+', icon: 'i-gift', bg: '#FCEFCC', fg: '#8A5300', whyIcon: 'i-info', why: 'More than 2 at a time', whyColor: 'var(--text-2)', can: false, goal: true, lock: 'locked', ageCls: '' }
    ];
    const tabs = [['family','Family shop'],['partner','Kite & Pebble']].map(([id, label]) => ({ label, on: id === shop ? 'true' : 'false', pick: () => this.setState({ shop: id }) }));
    const cur = 'shop';
    const nav = [['home','Home','i-home','/kid'],['chat','Bean','i-chat','/kid/chat'],['shop','Shop','i-store','/kid/shop'],['goals','Goals','i-target','/kid/goals'],['me','My jar','i-clock','/kid/activity']].map(([id, label, icon, href]) => ({ label, icon, href, cur: id === cur ? 'page' : 'false', fg: id === cur ? 'var(--brand-ink)' : 'var(--text-2)', bg: id === cur ? 'var(--brand-soft)' : 'transparent' }));
    return { theme: this.props.theme ?? 'light', items: shop === 'family' ? F : P, tabs, nav };
  }
}

export default function ChildShop(props) {
  const v = useDC(Logic, props);
  return (
    <>
      <div className="jb child" data-theme={v.theme} style={{ width: "100%", display: "flex", flexDirection: "column" }}>
        <header style={{ display: "flex", alignItems: "center", gap: "12px", padding: "16px clamp(16px, 3vw, 32px)", flexWrap: "wrap" }}>
          <h1 className="t-h2" style={{ marginRight: "auto" }}>
            Shop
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
          <div className="col" style={{ flex: "999 1 520px", minWidth: "0", gap: "18px" }}>
            <div className="seg" role="group" aria-label="Which shop" style={{ alignSelf: "flex-start", borderRadius: "999px" }}>
              {(v.tabs ?? []).map((t, i0) => (
                <Fragment key={i0}>
                  <button type="button" aria-pressed={t.on} onClick={t.pick} style={{ borderRadius: "999px", minHeight: "48px", fontSize: "16px", padding: "0 20px" }}>
                    {t.label}
                  </button>
                </Fragment>
              ))}
            </div>
            <p className="t-2" style={{ fontSize: "16px" }}>
              {"You can spend up to "}
              <strong>
                2 at a time
              </strong>
              . Things for older kids are marked.
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: "16px" }}>
              {(v.items ?? []).map((it, i0) => (
                <Fragment key={i0}>
                  <article className={`shop ${it.lock}`}>
                    <div className="pic" style={{ background: it.bg }}>
                      <span className={`age ${it.ageCls}`}>
                        {it.age}
                      </span>
                      <span className={`ic ${it.icon}`} aria-hidden="true" style={{ width: "48px", height: "48px", color: it.fg }}></span>
                    </div>
                    <div className="body">
                      <strong style={{ fontSize: "18px" }}>
                        {it.name}
                      </strong>
                      <span className="amt" style={{ fontSize: "18px" }}>
                        {it.price}
                        <span className="cur">
                          CCD
                        </span>
                      </span>
                      <span className="why" style={{ color: it.whyColor }}>
                        <span className={`ic ${it.whyIcon} sm`} aria-hidden="true"></span>
                        {it.why}
                      </span>
                      {it.can ? (
                        <>
                          <button className="btn btn-primary btn-sm" style={{ marginTop: "auto" }}>
                            <span className="ic i-chat sm" aria-hidden="true"></span>
                            Ask Bean
                          </button>
                        </>
                      ) : null}
                      {it.goal ? (
                        <>
                          <button className="btn btn-secondary btn-sm" style={{ marginTop: "auto" }}>
                            <span className="ic i-target sm" aria-hidden="true"></span>
                            Save for it
                          </button>
                        </>
                      ) : null}
                    </div>
                  </article>
                </Fragment>
              ))}
            </div>
          </div>
          <aside className="card col" style={{ flex: "1 1 300px", gap: "16px", borderWidth: "2px", borderRadius: "var(--r-xl)" }} aria-label="Buying with Bean">
            <span className="t-label" style={{ fontSize: "13px" }}>
              Buying with Bean
            </span>
            <div className="row" style={{ gap: "12px" }}>
              <span className="avatar av-grape">
                <svg viewBox="0 0 64 64" aria-hidden="true">
                  <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                  <circle cx="26" cy="32" r="3.2" fill="#1C1A2B"></circle>
                  <circle cx="40" cy="32" r="3.2" fill="#1C1A2B"></circle>
                  <path d="M28 41q5 4 10 0" stroke="#1C1A2B" strokeWidth="2.6" fill="none" strokeLinecap="round"></path>
                </svg>
              </span>
              <div className="bubble agent" style={{ maxWidth: "none", fontSize: "16px" }}>
                Story book is 1.00. You’ll have 3.50 left. Shall I buy it?
              </div>
            </div>
            <div className="row" style={{ gap: "10px" }}>
              <button className="btn btn-primary" style={{ flex: "1" }}>
                Yes, buy it
              </button>
              <button className="btn btn-secondary" style={{ flex: "1" }}>
                Not now
              </button>
            </div>
            <hr className="divider" />
            <ol className="steps">
              <li className="done">
                <span className="dot">
                  <span className="ic i-check sm" aria-hidden="true"></span>
                </span>
                <div className="t" style={{ fontSize: "16px" }}>
                  Ask Bean
                </div>
              </li>
              <li className="current">
                <span className="dot">
                  2
                </span>
                <div className="t" style={{ fontSize: "16px" }}>
                  Say yes
                </div>
              </li>
              <li>
                <span className="dot">
                  3
                </span>
                <div className="t" style={{ fontSize: "16px" }}>
                  Get your receipt
                </div>
              </li>
            </ol>
            <div className="well col" style={{ gap: "6px", borderRadius: "18px" }}>
              <div className="row between">
                <strong className="row" style={{ gap: "6px" }}>
                  <span className="ic i-check" aria-hidden="true" style={{ color: "var(--pos)" }}></span>
                  Receipt
                </strong>
                <span className="t-sm t-3">
                  16:47
                </span>
              </div>
              <div className="row between">
                <span>
                  Story book
                </span>
                <span className="amt">
                  −1.00
                  <span className="cur">
                    CCD
                  </span>
                </span>
              </div>
              <span className="t-sm t-3">
                Jar now 3.50 · ask Robin for your book
              </span>
            </div>
          </aside>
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
