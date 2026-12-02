'use client';
// GENERATED from design/ShopManager.dc.html. Remove this line once you edit the file by hand, so a re-import leaves it alone.
import Link from 'next/link';
import { Fragment } from 'react';
import { DCLogic, useDC } from '@/lib/dc';

class Logic extends DCLogic {
  renderVals() {
    const items = [
      { name: 'Story book', price: '1.00', age: '6+', kind: 'Item', icon: 'i-book', bg: '#E9E3FF', fg: '#5236C8', note: '3 sold' },
      { name: 'Space game', price: '1.50', age: '13+', kind: 'Item', icon: 'i-play', bg: '#DCEEFC', fg: '#1D5CB4', note: 'Editing' },
      { name: 'Game console', price: '50.00', age: '6+', kind: 'Item', icon: 'i-gift', bg: '#FFE7D7', fg: '#9E4116', note: 'Saving item' },
      { name: 'Pick Friday’s film', price: '1.00', age: '6+', kind: 'Reward', icon: 'i-target', bg: '#DCF2E6', fg: '#12704F', note: '1 sold' },
      { name: 'Stickers', price: '0.50', age: '6+', kind: 'Item', icon: 'i-gift', bg: '#FCEFCC', fg: '#8A5300', note: '6 sold' }
    ];
    return { theme: this.props.theme ?? 'light', items };
  }
}

export default function ShopManager(props) {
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
            <Link className="nav" href="/parent/shop" aria-current="page">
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
                Family shop
              </strong>
              <span className="testnet" style={{ marginLeft: "auto" }}>
                Testnet
              </span>
            </header>
            <header className="topbar">
              <span className="t-sm" style={{ fontWeight: "600" }}>
                Family shop
              </span>
              <span className="testnet" style={{ marginLeft: "auto" }}>
                Testnet
              </span>
            </header>
            <main className="page">
              <div className="section-head">
                <div className="col" style={{ gap: "4px" }}>
                  <h1 className="t-h2">
                    Family shop
                  </h1>
                  <p className="t-2">
                    Things and treats your kids can buy from you. Same badge check as any shop.
                  </p>
                </div>
                <button className="btn btn-primary">
                  <span className="ic i-plus" aria-hidden="true"></span>
                  Add item
                </button>
              </div>
              <div className="split">
                <div className="col" style={{ gap: "20px", minWidth: "0" }}>
                  <section className="col" style={{ gap: "12px" }}>
                    <div className="row between">
                      <h2 className="t-h4">
                        {"Items & rewards · 5"}
                      </h2>
                      <div className="seg" role="group" aria-label="Show">
                        <button type="button" aria-pressed="true">
                          All
                        </button>
                        <button type="button" aria-pressed="false">
                          Items
                        </button>
                        <button type="button" aria-pressed="false">
                          Rewards
                        </button>
                      </div>
                    </div>
                    <div className="g3">
                      {(v.items ?? []).map((it, i0) => (
                        <Fragment key={i0}>
                          <article className="shop">
                            <div className="pic" style={{ background: it.bg }}>
                              <span className="age">
                                {it.age}
                              </span>
                              <span className={`ic ${it.icon}`} aria-hidden="true" style={{ width: "44px", height: "44px", color: it.fg }}></span>
                            </div>
                            <div className="body">
                              <div className="row between">
                                <strong>
                                  {it.name}
                                </strong>
                                <span className="t-xs t-3">
                                  {it.kind}
                                </span>
                              </div>
                              <span className="amt">
                                {it.price}
                                <span className="cur">
                                  CCD
                                </span>
                              </span>
                              <div className="row" style={{ gap: "6px", marginTop: "auto" }}>
                                <button className="btn btn-secondary btn-sm">
                                  <span className="ic i-pencil sm" aria-hidden="true"></span>
                                  Edit
                                </button>
                                <span className="t-xs t-3">
                                  {it.note}
                                </span>
                              </div>
                            </div>
                          </article>
                        </Fragment>
                      ))}
                    </div>
                  </section>
                  <section className="card" style={{ padding: "8px 20px 4px" }}>
                    <div className="section-head" style={{ padding: "12px 4px 4px" }}>
                      <h2 className="t-h4">
                        Orders
                      </h2>
                      <span className="t-xs t-3">
                        1 to hand over
                      </span>
                    </div>
                    <div className="tl">
                      <div className="tl-row">
                        <span className="tl-ico out">
                          <span className="ic i-bag" aria-hidden="true"></span>
                        </span>
                        <span className="tl-what">
                          Story book · Maya
                        </span>
                        <span className="tl-meta">
                          {"Today 16:47 · paid 1.00 CCD "}
                          <a className="xlink" href="#">
                            {"b81c…3e90 "}
                            <span className="ic i-external" aria-hidden="true"></span>
                          </a>
                        </span>
                        <span className="tl-right">
                          <button className="btn btn-primary btn-sm">
                            <span className="ic i-check sm" aria-hidden="true"></span>
                            Mark fulfilled
                          </button>
                        </span>
                      </div>
                      <div className="tl-row">
                        <span className="tl-ico in">
                          <span className="ic i-gift" aria-hidden="true"></span>
                        </span>
                        <span className="tl-what">
                          Pick Friday’s film · Leo
                        </span>
                        <span className="tl-meta">
                          Fri 27 Nov · paid 1.00 CCD
                        </span>
                        <span className="tl-right">
                          <span className="pill pill-active">
                            <span className="ic i-check" aria-hidden="true"></span>
                            Fulfilled
                          </span>
                        </span>
                      </div>
                      <div className="tl-row">
                        <span className="tl-ico out">
                          <span className="ic i-bag" aria-hidden="true"></span>
                        </span>
                        <span className="tl-what">
                          Stickers · Maya
                        </span>
                        <span className="tl-meta">
                          Wed 25 Nov · paid 0.50 CCD
                        </span>
                        <span className="tl-right">
                          <span className="pill pill-active">
                            <span className="ic i-check" aria-hidden="true"></span>
                            Fulfilled
                          </span>
                        </span>
                      </div>
                    </div>
                  </section>
                </div>
                <aside className="card col" style={{ gap: "16px" }} aria-label="Edit item">
                  <div className="row between">
                    <h2 className="t-h4">
                      Edit item
                    </h2>
                    <button className="btn btn-ghost btn-icon btn-sm" aria-label="Close">
                      <span className="ic i-x" aria-hidden="true"></span>
                    </button>
                  </div>
                  <div className="field">
                    <label htmlFor="si-name">
                      Name
                    </label>
                    <input id="si-name" className="input" defaultValue="Space game" />
                  </div>
                  <div className="field">
                    <span className="lbl">
                      Picture
                    </span>
                    <div className="row wrap" style={{ gap: "8px" }}>
                      <button className="btn btn-secondary btn-icon" aria-label="Book picture">
                        <span className="ic i-book" aria-hidden="true"></span>
                      </button>
                      <button className="btn btn-icon" aria-label="Game picture" aria-pressed="true" style={{ background: "var(--brand-soft)", color: "var(--brand-ink)", border: "2px solid var(--brand)" }}>
                        <span className="ic i-play" aria-hidden="true"></span>
                      </button>
                      <button className="btn btn-secondary btn-icon" aria-label="Gift picture">
                        <span className="ic i-gift" aria-hidden="true"></span>
                      </button>
                      <button className="btn btn-secondary btn-icon" aria-label="Star picture">
                        <span className="ic i-target" aria-hidden="true"></span>
                      </button>
                      <button className="btn btn-secondary btn-sm">
                        <span className="ic i-plus sm" aria-hidden="true"></span>
                        Upload
                      </button>
                    </div>
                    <span className="hint">
                      Product pictures only — never photos of your children.
                    </span>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                    <div className="field">
                      <label htmlFor="si-price">
                        Price
                      </label>
                      <div className="input-group">
                        <input id="si-price" defaultValue="1.50" />
                        <span className="unit">
                          CCD
                        </span>
                      </div>
                    </div>
                    <div className="field">
                      <label htmlFor="si-age">
                        Minimum age
                      </label>
                      <div className="input-group">
                        <input id="si-age" defaultValue="13" />
                        <span className="unit">
                          +
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="field">
                    <span className="lbl">
                      Type
                    </span>
                    <div className="seg" role="group" aria-label="Type">
                      <button type="button" aria-pressed="true">
                        Item
                      </button>
                      <button type="button" aria-pressed="false">
                        Reward / treat
                      </button>
                    </div>
                  </div>
                  <div className="banner info">
                    <span className="ic i-info" aria-hidden="true"></span>
                    <div>
                      Maya (8–12) will see this as “For ages 13 and up”. Leo can buy it.
                    </div>
                  </div>
                  <div className="row" style={{ gap: "8px" }}>
                    <button className="btn btn-primary">
                      Save
                    </button>
                    <button className="btn btn-ghost" style={{ color: "var(--neg)" }}>
                      Remove
                    </button>
                  </div>
                  <hr className="divider" />
                  <span className="t-label">
                    Empty state
                  </span>
                  <div className="well col" style={{ alignItems: "center", textAlign: "center", gap: "6px" }}>
                    <span className="ic i-store lg" aria-hidden="true" style={{ color: "var(--text-3)" }}></span>
                    <strong className="t-sm">
                      Your shop is empty
                    </strong>
                    <span className="t-xs t-3">
                      Add a treat like “Pick Friday’s film” — it’s a gentle first purchase.
                    </span>
                  </div>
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
