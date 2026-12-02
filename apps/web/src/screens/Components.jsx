'use client';
// GENERATED from design/Components.dc.html. Remove this line once you edit the file by hand, so a re-import leaves it alone.
import { Fragment } from 'react';
import { DCLogic, useDC } from '@/lib/dc';

class Logic extends DCLogic {
  renderVals() {
    const theme = this.props.theme ?? 'light';
    const avs = ['grape','tangerine','mint','cherry','honey','sky'].map((c, i) => ({ cls: 'av-' + c, label: c + ' bean', on: i === 1 ? 'true' : 'false' }));
    return { theme, themeLabel: theme === 'dark' ? 'Dark theme' : 'Light theme', avs };
  }
}

export default function Components(props) {
  const v = useDC(Logic, props);
  return (
    <>
      <div className="jb" data-theme={v.theme} style={{ width: "100%", minHeight: "2700px", padding: "64px 72px", display: "flex", flexDirection: "column", gap: "32px" }}>
        <header className="section-head">
          <div className="col" style={{ gap: "6px" }}>
            <span className="t-label">
              {"JellyBean · "}
              {v.themeLabel}
            </span>
            <h1 className="t-h1">
              Components
            </h1>
          </div>
          <p className="t-2 t-sm" style={{ maxWidth: "520px" }}>
            Each block maps to one React component. Class names are the component's root; tokens come from the theme, so these render the same in light, dark and child mode.
          </p>
        </header>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "24px", alignItems: "start" }}>
          <section className="card col" style={{ gap: "16px" }}>
            <h2 className="t-label">
              Button
            </h2>
            <div className="row wrap">
              <button className="btn btn-primary">
                <span className="ic i-wallet" aria-hidden="true"></span>
                Sign in wallet
              </button>
              <button className="btn btn-secondary">
                Cancel
              </button>
              <button className="btn btn-ghost">
                Skip
              </button>
            </div>
            <div className="row wrap">
              <button className="btn btn-danger-outline">
                <span className="ic i-trash" aria-hidden="true"></span>
                Revoke agent
              </button>
              <button className="btn btn-primary btn-sm">
                Small
              </button>
              <button className="btn btn-primary" disabled>
                Disabled
              </button>
            </div>
            <div className="jb child" data-theme={v.theme} style={{ padding: "16px", borderRadius: "24px", display: "flex", gap: "10px", flexWrap: "wrap" }}>
              <button className="btn btn-primary">
                Ask Bean
              </button>
              <button className="btn btn-secondary">
                Not now
              </button>
            </div>
            <p className="t-xs t-3">
              Min height 44px (parent) / 56px (child). Child buttons are pills set in Lexend.
            </p>
          </section>
          <section className="card col" style={{ gap: "16px" }}>
            <h2 className="t-label">
              Status pill
            </h2>
            <div className="row wrap" style={{ gap: "8px" }}>
              <span className="pill pill-active">
                <span className="ic i-check" aria-hidden="true"></span>
                Active
              </span>
              <span className="pill pill-paused">
                <span className="ic i-pause" aria-hidden="true"></span>
                Paused
              </span>
              <span className="pill pill-revoked">
                <span className="ic i-x" aria-hidden="true"></span>
                Revoked
              </span>
              <span className="pill pill-unverified">
                <span className="ic i-alert" aria-hidden="true"></span>
                Unverified
              </span>
            </div>
            <div className="row wrap" style={{ gap: "8px" }}>
              <span className="pill pill-verified">
                <span className="ic i-shield" aria-hidden="true"></span>
                Verified adult
              </span>
              <span className="pill pill-pending">
                <span className="ic i-clock" aria-hidden="true"></span>
                Pending
              </span>
              <span className="pill pill-failed">
                <span className="ic i-alert" aria-hidden="true"></span>
                Failed
              </span>
            </div>
            <hr className="divider" />
            <h2 className="t-label">
              Testnet label · Age label · Chain tag
            </h2>
            <div className="row wrap" style={{ gap: "8px" }}>
              <span className="testnet">
                Testnet
              </span>
              <span className="age">
                6+
              </span>
              <span className="age">
                8–12
              </span>
              <span className="age">
                13+
              </span>
              <span className="age blocked">
                <span className="ic i-lock" aria-hidden="true" style={{ width: "12px", height: "12px", marginRight: "3px" }}></span>
                13+
              </span>
            </div>
            <div className="row wrap" style={{ gap: "8px" }}>
              <span className="chain chain-ccd">
                <span className="glyph" aria-hidden="true"></span>
                Concordium
              </span>
              <span className="chain chain-eth">
                <span className="glyph" aria-hidden="true"></span>
                Ethereum
              </span>
            </div>
          </section>
          <section className="card col" style={{ gap: "16px" }}>
            <h2 className="t-label">
              Amount display
            </h2>
            <div className="row between">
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
            <div className="row between">
              <span className="t-sm t-2">
                Lesson reward
              </span>
              <span className="amt pos">
                +0.50
                <span className="cur">
                  CCD
                </span>
              </span>
            </div>
            <div className="row between">
              <span className="t-sm t-2">
                Story book
              </span>
              <span className="amt neg">
                −1.00
                <span className="cur">
                  CCD
                </span>
              </span>
            </div>
            <div className="row between">
              <span className="t-sm t-2">
                Space game (refused)
              </span>
              <span className="amt void">
                1.50
                <span className="cur">
                  CCD
                </span>
              </span>
            </div>
            <div className="row between">
              <span className="t-sm t-2">
                Later: stablecoin
              </span>
              <span className="amt">
                5.00
                <span className="cur">
                  USDJ
                </span>
              </span>
            </div>
            <p className="t-xs t-3">
              Props: value, asset (symbol + decimals), sign. Symbol is a suffix so any currency fits. Refused amounts are struck, not red.
            </p>
          </section>
          <section className="card col" style={{ gap: "16px" }}>
            <h2 className="t-label">
              Agent badge chip
            </h2>
            <div className="row wrap">
              <span className="badge-chip">
                <span className="ic i-shield sm" aria-hidden="true"></span>
                JyP9Vd…VwM3
                <button className="copy" aria-label="Copy badge id">
                  <span className="ic i-copy sm" aria-hidden="true"></span>
                </button>
              </span>
              <span className="badge-chip">
                <span className="ic i-shield sm" aria-hidden="true"></span>
                Agent #1628
              </span>
            </div>
            <div className="badge-big">
              <div className="row" style={{ gap: "10px" }}>
                <span className="avatar av-grape">
                  <svg viewBox="0 0 64 64" aria-hidden="true">
                    <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                    <circle cx="26" cy="32" r="3.2" fill="#1C1A2B"></circle>
                    <circle cx="40" cy="32" r="3.2" fill="#1C1A2B"></circle>
                    <path d="M28 41q5 4 10 0" stroke="#1C1A2B" strokeWidth="2.6" fill="none" strokeLinecap="round"></path>
                  </svg>
                </span>
                <div className="col" style={{ gap: "2px" }}>
                  <strong>
                    Bean
                  </strong>
                  <span className="t-xs t-3">
                    Agent #1628 · band 8–12
                  </span>
                </div>
              </div>
              <img src="/qr-sample.svg" alt="QR code for agent badge JyP9Vd7z2nNJMgAatVwM3" style={{ width: "148px", height: "148px", borderRadius: "10px" }} />
              <span className="hash">
                {"JyP9Vd7z2nNJMgAatVwM3 "}
                <span className="ic i-copy" aria-hidden="true"></span>
              </span>
            </div>
          </section>
          <section className="card col" style={{ gap: "16px" }}>
            <h2 className="t-label">
              Explorer link · hash
            </h2>
            <div className="col" style={{ gap: "8px" }}>
              <a className="xlink" href="#">
                {"tx 8f3a…c21e "}
                <span className="ic i-external" aria-hidden="true"></span>
              </a>
              <a className="xlink" href="#">
                {"block 12,984,113 "}
                <span className="ic i-external" aria-hidden="true"></span>
              </a>
              <span className="row" style={{ gap: "8px" }}>
                <span className="chain chain-eth">
                  <span className="glyph" aria-hidden="true"></span>
                  Ethereum
                </span>
                <a className="xlink" href="#">
                  {"0x7d1e…a90b "}
                  <span className="ic i-external" aria-hidden="true"></span>
                </a>
              </span>
              <span className="hash">
                {"3kBx…Qm7P "}
                <span className="ic i-copy" aria-hidden="true"></span>
              </span>
            </div>
            <p className="t-xs t-3">
              6 + 4 characters, mono, copy on click, opens the block explorer in a new tab. Always secondary to the plain-words line above it.
            </p>
            <hr className="divider" />
            <h2 className="t-label">
              Goal progress
            </h2>
            <div className="col" style={{ gap: "8px" }}>
              <div className="row between">
                <strong>
                  Family trip to the zoo
                </strong>
                <span className="t-sm t-num">
                  <strong>
                    14
                  </strong>
                  {" / 40 CCD"}
                </span>
              </div>
              <div className="progress lg" role="progressbar" aria-valuenow="35" aria-valuemin="0" aria-valuemax="100" aria-label="Family trip to the zoo, 35 percent">
                <span style={{ width: "35%" }}></span>
              </div>
              <span className="t-xs t-3">
                35% · 4 people adding
              </span>
            </div>
          </section>
          <section className="card col" style={{ gap: "14px" }}>
            <h2 className="t-label">
              Balance jar
            </h2>
            <div className="row" style={{ gap: "20px", alignItems: "center" }}>
              <div className="jar" style={{ width: "150px" }} role="img" aria-label="Jar about one third full, 4.50 CCD">
                <svg viewBox="0 0 180 240" aria-hidden="true">
                  <rect x="42" y="6" width="96" height="24" rx="8" fill="#5236C8"></rect>
                  <path d="M36 34h108q12 0 12 12v4q12 6 12 22v132q0 28-28 28H40q-28 0-28-28V72q0-16 12-22v-4q0-12 12-12z" fill="var(--glass)" stroke="var(--glass-edge)" strokeWidth="3"></path>
                  <g>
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
                  </g>
                  <path d="M30 80q-4 40 0 80" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity=".5" fill="none"></path>
                </svg>
              </div>
              <div className="col" style={{ gap: "6px" }}>
                <span className="amt lg">
                  4.50
                  <span className="cur">
                    CCD
                  </span>
                </span>
                <span className="testnet" style={{ alignSelf: "flex-start" }}>
                  Testnet
                </span>
                <p className="t-xs t-3">
                  Beans fill to balance ÷ a soft cap (weekly allowance × 4). New beans drop in with --ease-spring when Maya earns. Spending removes beans quietly.
                </p>
              </div>
            </div>
          </section>
          <section className="card col" style={{ gap: "8px", gridColumn: "span 2" }}>
            <div className="row between">
              <h2 className="t-label">
                Timeline row
              </h2>
              <span className="t-xs t-3">
                purchase · reward · allowance · goal · refused
              </span>
            </div>
            <div className="tl">
              <div className="tl-row">
                <span className="tl-ico in">
                  <span className="ic i-gift" aria-hidden="true"></span>
                </span>
                <span className="tl-what">
                  Lesson reward · “Needs and wants”
                </span>
                <span className="tl-meta">
                  <span className="avatar sm av-tangerine" style={{ width: "20px", height: "20px" }}>
                    <svg viewBox="0 0 64 64" aria-hidden="true">
                      <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                    </svg>
                  </span>
                  {"Maya · Bean "}
                  <span className="chain chain-ccd">
                    <span className="glyph" aria-hidden="true"></span>
                    Concordium
                  </span>
                  {" Today 16:42"}
                </span>
                <span className="tl-right">
                  <span className="amt pos">
                    +0.50
                    <span className="cur">
                      CCD
                    </span>
                  </span>
                  <a className="xlink" href="#">
                    {"tx 4c9e…01ab "}
                    <span className="ic i-external" aria-hidden="true"></span>
                  </a>
                </span>
              </div>
              <div className="tl-row">
                <span className="tl-ico no">
                  <span className="ic i-x" aria-hidden="true"></span>
                </span>
                <span className="tl-what">
                  {"Refused · Space game "}
                  <span className="tl-reason">
                    — age limit (13+, Maya is 8–12)
                  </span>
                </span>
                <span className="tl-meta">
                  {"Maya · Bean · Family shop "}
                  <span className="chain chain-ccd">
                    <span className="glyph" aria-hidden="true"></span>
                    Concordium
                  </span>
                  {" Today 16:50"}
                </span>
                <span className="tl-right">
                  <span className="amt void">
                    1.50
                    <span className="cur">
                      CCD
                    </span>
                  </span>
                  <a className="xlink" href="#">
                    {"record 77d2…e0f4 "}
                    <span className="ic i-external" aria-hidden="true"></span>
                  </a>
                </span>
              </div>
              <div className="tl-row">
                <span className="tl-ico out">
                  <span className="ic i-bag" aria-hidden="true"></span>
                </span>
                <span className="tl-what">
                  {"Bought · Comic pack at Kite & Pebble"}
                </span>
                <span className="tl-meta">
                  {"Leo · Pip "}
                  <span className="chain chain-eth">
                    <span className="glyph" aria-hidden="true"></span>
                    Ethereum
                  </span>
                  {" Yesterday 11:05"}
                </span>
                <span className="tl-right">
                  <span className="amt neg">
                    −2.00
                    <span className="cur">
                      CCD
                    </span>
                  </span>
                  <span className="row" style={{ gap: "8px" }}>
                    <a className="xlink" href="#">
                      {"ccd 2e1f…77a0 "}
                      <span className="ic i-external" aria-hidden="true"></span>
                    </a>
                    <a className="xlink" href="#">
                      {"eth 0x91c…4d2e "}
                      <span className="ic i-external" aria-hidden="true"></span>
                    </a>
                  </span>
                </span>
              </div>
            </div>
          </section>
          <section className="card col" style={{ gap: "14px" }}>
            <h2 className="t-label">
              Refusal card
            </h2>
            <div className="refusal">
              <span className="ri">
                <span className="ic i-x" aria-hidden="true"></span>
              </span>
              <div>
                <h4>
                  Refused: over the limit
                </h4>
                <p>
                  Game console costs 50 CCD. Bean’s limit is 2 CCD per purchase.
                </p>
                <a className="xlink" href="#" style={{ marginTop: "6px" }}>
                  {"record 9a04…5c1d "}
                  <span className="ic i-external" aria-hidden="true"></span>
                </a>
              </div>
            </div>
            <div className="jb child" data-theme={v.theme} style={{ padding: "14px", borderRadius: "24px" }}>
              <div className="refusal">
                <span className="ri">
                  <span className="ic i-info lg" aria-hidden="true"></span>
                </span>
                <div>
                  <h4 style={{ fontSize: "18px" }}>
                    That one is too big for now
                  </h4>
                  <p style={{ fontSize: "15px" }}>
                    The console is 50 beans. You can spend up to 2 beans at a time. Want to save for it?
                  </p>
                </div>
              </div>
            </div>
          </section>
          <section className="card col" style={{ gap: "6px" }}>
            <h2 className="t-label" style={{ marginBottom: "6px" }}>
              Rule editor row
            </h2>
            <div className="rule">
              <div>
                <div className="name">
                  Age band
                </div>
                <div className="desc">
                  Shops check this before selling
                </div>
              </div>
              <span className="val">
                8–12
              </span>
              <button className="btn btn-ghost btn-sm">
                <span className="ic i-pencil sm" aria-hidden="true"></span>
                Edit
              </button>
            </div>
            <div className="rule editing">
              <div className="row between">
                <div className="name">
                  Limit per purchase
                </div>
                <span className="pill pill-pending">
                  <span className="ic i-wallet" aria-hidden="true"></span>
                  Needs signature
                </span>
              </div>
              <div className="input-group">
                <input aria-label="Limit per purchase" defaultValue="3.00" />
                <span className="unit">
                  CCD
                </span>
              </div>
              <div className="t-xs t-3">
                Was 2.00 CCD. Takes effect once the change is on chain (≈10 s).
              </div>
              <div className="row" style={{ gap: "8px" }}>
                <button className="btn btn-primary btn-sm">
                  <span className="ic i-wallet sm" aria-hidden="true"></span>
                  Sign change
                </button>
                <button className="btn btn-ghost btn-sm">
                  Cancel
                </button>
              </div>
            </div>
            <div className="rule">
              <div>
                <div className="name">
                  Weekly allowance
                </div>
                <div className="desc">
                  Paid Mondays from the treasury
                </div>
              </div>
              <span className="val">
                5.00 CCD
              </span>
              <button className="btn btn-ghost btn-sm">
                <span className="ic i-pencil sm" aria-hidden="true"></span>
                Edit
              </button>
            </div>
          </section>
          <section className="card col" style={{ gap: "14px", background: "var(--surface-2)" }}>
            <h2 className="t-label">
              Wallet signature dialog
            </h2>
            <div className="dialog" role="dialog" aria-label="Approve in your wallet">
              <div className="col" style={{ gap: "14px" }}>
                <span className="avatar" style={{ "--av-bg": "var(--brand-soft)", color: "var(--brand)" }}>
                  <span className="ic i-wallet lg" aria-hidden="true"></span>
                </span>
                <div>
                  <h3 className="t-h4">
                    Approve in your wallet
                  </h3>
                  <p className="t-sm t-2">
                    We sent this change to your Concordium wallet. Check the details match, then approve there.
                  </p>
                </div>
                <dl className="sig-preview" style={{ margin: "0" }}>
                  <dt>
                    Action
                  </dt>
                  <dd>
                    Update rule
                  </dd>
                  <dt>
                    Agent
                  </dt>
                  <dd>
                    Bean · #1628
                  </dd>
                  <dt>
                    Limit per purchase
                  </dt>
                  <dd>
                    2.00 → 3.00 CCD
                  </dd>
                  <dt>
                    Network fee
                  </dt>
                  <dd>
                    ≈ 0.003 CCD
                  </dd>
                </dl>
                <div className="row" style={{ gap: "8px", color: "var(--text-3)" }}>
                  <span className="sk" style={{ width: "16px", height: "16px", borderRadius: "50%" }}></span>
                  <span className="t-sm">
                    Waiting for your signature…
                  </span>
                </div>
                <button className="btn btn-secondary btn-block">
                  Cancel
                </button>
              </div>
            </div>
          </section>
          <section className="card col" style={{ gap: "14px" }}>
            <h2 className="t-label">
              Transaction progress stepper
            </h2>
            <ol className="steps">
              <li className="done">
                <span className="dot">
                  <span className="ic i-check sm" aria-hidden="true"></span>
                </span>
                <div>
                  <div className="t">
                    Signed in wallet
                  </div>
                  <div className="s">
                    16:42:03
                  </div>
                </div>
              </li>
              <li className="done">
                <span className="dot">
                  <span className="ic i-check sm" aria-hidden="true"></span>
                </span>
                <div>
                  <div className="t">
                    Sent to Concordium
                  </div>
                  <div className="s">
                    <a className="xlink" href="#">
                      {"tx 8f3a…c21e "}
                      <span className="ic i-external" aria-hidden="true"></span>
                    </a>
                  </div>
                </div>
              </li>
              <li className="current">
                <span className="dot">
                  3
                </span>
                <div>
                  <div className="t">
                    Confirming
                  </div>
                  <div className="s">
                    Usually under 10 seconds
                  </div>
                </div>
              </li>
              <li>
                <span className="dot">
                  4
                </span>
                <div>
                  <div className="t">
                    Done
                  </div>
                </div>
              </li>
            </ol>
            <ol className="steps">
              <li className="done">
                <span className="dot">
                  <span className="ic i-check sm" aria-hidden="true"></span>
                </span>
                <div>
                  <div className="t">
                    Signed in wallet
                  </div>
                </div>
              </li>
              <li className="failed">
                <span className="dot">
                  <span className="ic i-x sm" aria-hidden="true"></span>
                </span>
                <div>
                  <div className="t">
                    Not confirmed
                  </div>
                  <div className="s">
                    Wallet balance too low for the fee. Nothing changed.
                  </div>
                </div>
              </li>
            </ol>
          </section>
          <section className="card col" style={{ gap: "14px" }}>
            <h2 className="t-label">
              Child avatar picker
            </h2>
            <div className="avatar-pick" role="group" aria-label="Choose a bean">
              {(v.avs ?? []).map((a, i0) => (
                <Fragment key={i0}>
                  <button aria-pressed={a.on} aria-label={a.label}>
                    <span className={`avatar lg ${a.cls}`}>
                      <svg viewBox="0 0 64 64" aria-hidden="true">
                        <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                        <circle cx="26" cy="32" r="3.2" fill="#1C1A2B"></circle>
                        <circle cx="40" cy="32" r="3.2" fill="#1C1A2B"></circle>
                        <path d="M28 41q5 4 10 0" stroke="#1C1A2B" strokeWidth="2.6" fill="none" strokeLinecap="round"></path>
                      </svg>
                    </span>
                  </button>
                </Fragment>
              ))}
            </div>
            <p className="t-xs t-3">
              Six bean colours. No photo upload exists — by design.
            </p>
            <hr className="divider" />
            <h2 className="t-label">
              Inputs
            </h2>
            <div className="field">
              <label htmlFor="c-name">
                Child’s first name
              </label>
              <input id="c-name" className="input" defaultValue="Maya" />
              <span className="hint">
                First name only. Never shown on public pages.
              </span>
            </div>
            <div className="row between">
              <span className="switch on">
                <span className="track" aria-hidden="true"></span>
                Active
              </span>
              <div className="seg" role="group" aria-label="Age band">
                <button aria-pressed="false">
                  6–7
                </button>
                <button aria-pressed="true">
                  8–12
                </button>
                <button aria-pressed="false">
                  13–15
                </button>
              </div>
            </div>
          </section>
          <section className="card col" style={{ gap: "14px" }}>
            <h2 className="t-label">
              Lesson card
            </h2>
            <div className="lesson">
              <span className="art" style={{ background: "var(--pos-soft)", color: "var(--pos)" }}>
                <span className="ic i-book lg" aria-hidden="true"></span>
              </span>
              <div className="grow">
                <strong>
                  Needs and wants
                </strong>
                <div className="t-xs t-3">
                  5 short steps · quiz
                </div>
              </div>
              <span className="pill pill-active">
                <span className="ic i-check" aria-hidden="true"></span>
                Done
              </span>
            </div>
            <div className="lesson">
              <span className="art" style={{ background: "var(--brand-soft)", color: "var(--brand-ink)" }}>
                <span className="ic i-target lg" aria-hidden="true"></span>
              </span>
              <div className="grow">
                <strong>
                  Saving for later
                </strong>
                <div className="t-xs t-3">
                  Earn 0.5 CCD
                </div>
              </div>
              <span className="ic i-chevron" aria-hidden="true"></span>
            </div>
          </section>
          <section className="card col" style={{ gap: "14px", gridColumn: "span 2" }}>
            <h2 className="t-label">
              Shop item card
            </h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "14px" }}>
              <div className="shop">
                <div className="pic" style={{ background: "#E9E3FF" }}>
                  <span className="age">
                    6+
                  </span>
                  <span className="ic i-book xl" aria-hidden="true" style={{ color: "#5236C8", width: "48px", height: "48px" }}></span>
                </div>
                <div className="body">
                  <strong>
                    Story book
                  </strong>
                  <span className="amt">
                    1.00
                    <span className="cur">
                      CCD
                    </span>
                  </span>
                  <span className="why" style={{ color: "var(--pos)" }}>
                    <span className="ic i-check sm" aria-hidden="true"></span>
                    You can buy this
                  </span>
                </div>
              </div>
              <div className="shop locked">
                <div className="pic" style={{ background: "#DCEEFC" }}>
                  <span className="age blocked">
                    13+
                  </span>
                  <span className="ic i-play xl" aria-hidden="true" style={{ color: "#1D5CB4", width: "48px", height: "48px" }}></span>
                </div>
                <div className="body">
                  <strong>
                    Space game
                  </strong>
                  <span className="amt">
                    1.50
                    <span className="cur">
                      CCD
                    </span>
                  </span>
                  <span className="why">
                    <span className="ic i-lock sm" aria-hidden="true"></span>
                    For ages 13 and up
                  </span>
                </div>
              </div>
              <div className="shop locked">
                <div className="pic" style={{ background: "#FFE7D7" }}>
                  <span className="age">
                    6+
                  </span>
                  <span className="ic i-gift xl" aria-hidden="true" style={{ color: "#9E4116", width: "48px", height: "48px" }}></span>
                </div>
                <div className="body">
                  <strong>
                    Game console
                  </strong>
                  <span className="amt">
                    50.00
                    <span className="cur">
                      CCD
                    </span>
                  </span>
                  <span className="why">
                    <span className="ic i-lock sm" aria-hidden="true"></span>
                    More than your 2 CCD limit
                  </span>
                </div>
              </div>
            </div>
          </section>
          <section className="card col" style={{ gap: "12px" }}>
            <h2 className="t-label">
              Loading skeleton
            </h2>
            <div className="row">
              <span className="sk" style={{ width: "44px", height: "44px", borderRadius: "50%" }}></span>
              <div className="col grow" style={{ gap: "8px" }}>
                <span className="sk" style={{ height: "12px", width: "60%" }}></span>
                <span className="sk" style={{ height: "10px", width: "40%" }}></span>
              </div>
            </div>
            <div className="row">
              <span className="sk" style={{ width: "44px", height: "44px", borderRadius: "50%" }}></span>
              <div className="col grow" style={{ gap: "8px" }}>
                <span className="sk" style={{ height: "12px", width: "70%" }}></span>
                <span className="sk" style={{ height: "10px", width: "30%" }}></span>
              </div>
            </div>
            <div className="banner neg">
              <span className="ic i-alert" aria-hidden="true"></span>
              <div className="grow">
                <strong>
                  Can’t reach the network.
                </strong>
                {" Balances may be out of date."}
              </div>
              <button className="btn btn-secondary btn-sm">
                Retry
              </button>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
