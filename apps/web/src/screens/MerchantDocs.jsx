'use client';
// GENERATED from design/MerchantDocs.dc.html. Remove this line once you edit the file by hand, so a re-import leaves it alone.
import Link from 'next/link';
import { Fragment } from 'react';
import { DCLogic, useDC } from '@/lib/dc';

class Logic extends DCLogic {
  renderVals() {
    const cur = (this.state && this.state.c) || 'ok';
    const T = {
      ok: { amt: '1.00', age: '6', cls: 'pos', icon: 'i-check', head: 'Sold — within the rules', body: 'Agent #1628 · band 8–12 · verified adult', rec: '4c9e…01ab', json: '{ "ok": true, "payTo": "3kBx…Qm7P", "band": "8-12" }' },
      age: { amt: '1.50', age: '13', cls: 'neg', icon: 'i-x', head: 'Refused — age limit', body: 'Item is 13+. Agent is in band 8–12.', rec: '77d2…e0f4', json: '{ "ok": false, "reason": "age_limit" }' },
      over: { amt: '50.00', age: '6', cls: 'neg', icon: 'i-x', head: 'Refused — over the limit', body: '50.00 CCD is more than the 2.00 CCD limit per purchase.', rec: '9a04…5c1d', json: '{ "ok": false, "reason": "over_limit", "limit": "2.00" }' }
    };
    const cases = [['ok','Within rules'],['age','Age 13+'],['over','50 CCD']].map(([id, label]) => ({ label, on: id === cur ? 'true' : 'false', pick: () => this.setState({ c: id }) }));
    return { theme: this.props.theme ?? 'light', t: T[cur], cases };
  }
}

export default function MerchantDocs(props) {
  const v = useDC(Logic, props);
  return (
    <>
      <div className="jb" data-theme={v.theme} style={{ width: "100%" }}>
        <nav style={{ display: "flex", alignItems: "center", gap: "16px", padding: "18px clamp(16px, 4vw, 56px)", borderBottom: "1px solid var(--border)", flexWrap: "wrap" }}>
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
          <span className="t-sm t-3">
            for merchants
          </span>
          <div className="row" style={{ marginLeft: "auto", gap: "8px" }}>
            <span className="testnet">
              Testnet
            </span>
            <Link className="btn btn-secondary btn-sm hide-phone" href="/store">
              See a live shop
            </Link>
          </div>
        </nav>
        <main style={{ maxWidth: "1180px", margin: "0 auto", padding: "clamp(28px, 5vw, 64px) clamp(16px, 4vw, 40px)", display: "flex", flexDirection: "column", gap: "48px" }}>
          <header className="col" style={{ gap: "14px", maxWidth: "720px" }}>
            <span className="t-label">
              Merchant guide
            </span>
            <h1 className="t-h1">
              Check the badge. Then take the payment.
            </h1>
            <p className="t-lead">
              One call tells you if a child’s agent may buy this item at this price. If not, you get a plain reason to show at checkout. Every answer is recorded on chain, so parents see it too.
            </p>
          </header>
          <ol className="g3" style={{ listStyle: "none", margin: "0", padding: "0" }}>
            <li className="card col" style={{ gap: "10px" }}>
              <span className="n" style={{ width: "28px", height: "28px", borderRadius: "50%", display: "grid", placeItems: "center", background: "var(--brand)", color: "var(--on-brand)", fontWeight: "700" }}>
                1
              </span>
              <h2 className="t-h4">
                Install the SDK
              </h2>
              <p className="t-sm t-2">
                npm package for Node and the browser. No account needed on testnet.
              </p>
              <span className="hash">
                npm i @jellybean/check
              </span>
            </li>
            <li className="card col" style={{ gap: "10px" }}>
              <span className="n" style={{ width: "28px", height: "28px", borderRadius: "50%", display: "grid", placeItems: "center", background: "var(--brand)", color: "var(--on-brand)", fontWeight: "700" }}>
                2
              </span>
              <h2 className="t-h4">
                Tag items with a minimum age
              </h2>
              <p className="t-sm t-2">
                Optional. Items without one are open to every age band.
              </p>
              <span className="row" style={{ gap: "6px" }}>
                <span className="age">
                  6+
                </span>
                <span className="age">
                  13+
                </span>
              </span>
            </li>
            <li className="card col" style={{ gap: "10px" }}>
              <span className="n" style={{ width: "28px", height: "28px", borderRadius: "50%", display: "grid", placeItems: "center", background: "var(--brand)", color: "var(--on-brand)", fontWeight: "700" }}>
                3
              </span>
              <h2 className="t-h4">
                Check before you charge
              </h2>
              <p className="t-sm t-2">
                Call check() with the badge, the amount and the age. Sell on ok, refuse with the reason otherwise.
              </p>
              <span className="row" style={{ gap: "6px" }}>
                <span className="chain chain-ccd">
                  <span className="glyph" aria-hidden="true"></span>
                  Concordium
                </span>
                <span className="chain chain-eth">
                  <span className="glyph" aria-hidden="true"></span>
                  Ethereum
                </span>
              </span>
            </li>
          </ol>
          <section className="split" style={{ alignItems: "start" }}>
            <div className="col" style={{ gap: "12px", minWidth: "0" }}>
              <div className="section-head">
                <h2 className="t-h3">
                  Code
                </h2>
                <div className="seg" role="group" aria-label="Language">
                  <button type="button" aria-pressed="true">
                    TypeScript
                  </button>
                  <button type="button" aria-pressed="false">
                    HTTP
                  </button>
                  <button type="button" aria-pressed="false">
                    Solidity
                  </button>
                </div>
              </div>
              <div style={{ position: "relative" }}>
                <pre className="t-mono" style={{ margin: "0", background: "#1C1A2B", color: "#E8E5F5", padding: "24px", borderRadius: "var(--r-lg)", fontSize: "13px", lineHeight: "1.75", overflowX: "auto" }}>
                  {"import { check } from \"@jellybean/check\"; const result = await check({ badge: \"JyP9Vd7z2nNJMgAatVwM3\", // from QR or agent request amount: { value: \"1.50\", asset: \"CCD\" }, minAge: 13, // from your item merchant: \"kite-and-pebble\", }); if (result.ok) { await charge(result.payTo, \"1.50\"); } else { showRefusal(result.reason, result.message); // reason: \"age_limit\" | \"over_limit\" | \"paused\" // | \"revoked\" | \"no_verified_adult\" }"}
                </pre>
                <button className="btn btn-sm" style={{ position: "absolute", top: "12px", right: "12px", background: "#2C2A40", color: "#E8E5F5" }}>
                  <span className="ic i-copy sm" aria-hidden="true"></span>
                  Copy
                </button>
              </div>
              <div className="card flat" style={{ padding: "4px 20px" }}>
                <div className="rule">
                  <div>
                    <div className="name t-mono" style={{ fontSize: "13px" }}>
                      age_limit
                    </div>
                    <div className="desc">
                      Item’s minimum age is above the agent’s band
                    </div>
                  </div>
                  <span className="t-sm t-2">
                    “This item is for older buyers.”
                  </span>
                  <span></span>
                </div>
                <div className="rule">
                  <div>
                    <div className="name t-mono" style={{ fontSize: "13px" }}>
                      over_limit
                    </div>
                    <div className="desc">
                      Amount is more than the limit per purchase
                    </div>
                  </div>
                  <span className="t-sm t-2">
                    “That’s over this agent’s limit.”
                  </span>
                  <span></span>
                </div>
                <div className="rule">
                  <div>
                    <div className="name t-mono" style={{ fontSize: "13px" }}>
                      paused
                    </div>
                    <div className="desc">
                      The guardian paused this agent
                    </div>
                  </div>
                  <span className="t-sm t-2">
                    “This agent is paused right now.”
                  </span>
                  <span></span>
                </div>
                <div className="rule">
                  <div>
                    <div className="name t-mono" style={{ fontSize: "13px" }}>
                      no_verified_adult
                    </div>
                    <div className="desc">
                      No valid adult proof, or revoked
                    </div>
                  </div>
                  <span className="t-sm t-2">
                    “We can’t accept this agent.”
                  </span>
                  <span></span>
                </div>
              </div>
            </div>
            <aside className="card pad-lg col" style={{ gap: "16px" }}>
              <div className="row between">
                <h2 className="t-h4">
                  Live test
                </h2>
                <span className="testnet">
                  Testnet
                </span>
              </div>
              <div className="field">
                <label htmlFor="mt-badge">
                  Badge
                </label>
                <div className="input-group">
                  <input id="mt-badge" defaultValue="JyP9Vd7z2nNJMgAatVwM3" style={{ fontFamily: "var(--font-mono)", fontSize: "13px" }} />
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <div className="field">
                  <label htmlFor="mt-amt">
                    Amount
                  </label>
                  <div className="input-group">
                    <input id="mt-amt" defaultValue={v.t.amt} />
                    <span className="unit">
                      CCD
                    </span>
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="mt-age">
                    Min age
                  </label>
                  <div className="input-group">
                    <input id="mt-age" defaultValue={v.t.age} />
                    <span className="unit">
                      yrs
                    </span>
                  </div>
                </div>
              </div>
              <div className="field">
                <span className="lbl">
                  Try a case
                </span>
                <div className="seg" role="group" aria-label="Test case">
                  {(v.cases ?? []).map((c, i0) => (
                    <Fragment key={i0}>
                      <button type="button" aria-pressed={c.on} onClick={c.pick}>
                        {c.label}
                      </button>
                    </Fragment>
                  ))}
                </div>
              </div>
              <button className="btn btn-primary btn-block">
                Run check
              </button>
              <div className={`banner ${v.t.cls}`} aria-live="polite">
                <span className={`ic ${v.t.icon}`} aria-hidden="true"></span>
                <div className="col" style={{ gap: "4px" }}>
                  <strong>
                    {v.t.head}
                  </strong>
                  <span>
                    {v.t.body}
                  </span>
                  <a className="xlink" href="#">
                    {"record "}
                    {v.t.rec}
                    {" "}
                    <span className="ic i-external" aria-hidden="true"></span>
                  </a>
                </div>
              </div>
              <pre className="t-mono" style={{ margin: "0", background: "var(--surface-2)", padding: "14px", borderRadius: "var(--r-md)", fontSize: "12px", lineHeight: "1.6", whiteSpace: "pre-wrap" }}>
                {v.t.json}
              </pre>
            </aside>
          </section>
        </main>
      </div>
    </>
  );
}
