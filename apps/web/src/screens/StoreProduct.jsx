'use client';
// GENERATED from design/StoreProduct.dc.html. Remove this line once you edit the file by hand, so a re-import leaves it alone.
import Link from 'next/link';
import { Fragment } from 'react';
import { DCLogic, useDC } from '@/lib/dc';

class Logic extends DCLogic {
  renderVals() {
    const st = (this.state && this.state.st) || this.props.view || 'pay';
    const is = { pay: st === 'pay', sold: st === 'sold', refused: st === 'refused' };
    const go = { pay: () => this.setState({ st: 'pay' }), sold: () => this.setState({ st: 'sold' }) };
    const tabs = [['pay','Pay'],['sold','Sold'],['refused','Refused']].map(([id, label]) => ({ label, on: id === st ? 'true' : 'false', bg: id === st ? '#1F3D2B' : 'transparent', fg: id === st ? '#F4EFE4' : '#1F3D2B', pick: () => this.setState({ st: id }) }));
    const qty = st === 'refused' ? 2 : 1;
    return { is, go, tabs, qty, total: (1.8 * qty).toFixed(2) };
  }
}

export default function StoreProduct(props) {
  const v = useDC(Logic, props);
  return (
    <>
      <div style={{ width: "100%", background: "#F4EFE4", color: "#1E2A22", fontFamily: "'Work Sans', system-ui, sans-serif" }}>
        <header style={{ display: "flex", alignItems: "center", gap: "16px", padding: "18px clamp(16px, 4vw, 56px)", borderBottom: "1px solid #D8CFBC", flexWrap: "wrap" }}>
          <Link href="/store" style={{ font: "700 26px/1 Fraunces, serif", color: "#1F3D2B", textDecoration: "none" }}>
            {"Kite "}
            <span style={{ color: "#B5532E" }}>
              {"&"}
            </span>
            {" Pebble"}
          </Link>
          <Link href="/store" style={{ marginLeft: "auto", color: "#1E2A22", fontSize: "15px" }}>
            ← All things
          </Link>
        </header>
        <main style={{ maxWidth: "1180px", margin: "0 auto", padding: "clamp(20px, 4vw, 48px) clamp(16px, 4vw, 56px)", display: "flex", flexWrap: "wrap", gap: "40px", alignItems: "flex-start" }}>
          <div style={{ flex: "1 1 380px", aspectRatio: "1", maxWidth: "560px", borderRadius: "8px", background: "#E4E9DE", display: "grid", placeItems: "center", position: "relative" }}>
            <svg viewBox="0 0 200 200" width="60%" aria-hidden="true">
              <rect x="40" y="88" width="120" height="30" rx="6" transform="rotate(-20 100 103)" fill="#1F3D2B"></rect>
              <rect x="132" y="70" width="30" height="40" rx="4" transform="rotate(-20 147 90)" fill="#B5532E"></rect>
              <path d="M90 120 L70 180 M110 116 L130 180" stroke="#1F3D2B" strokeWidth="6" strokeLinecap="round"></path>
            </svg>
            <span style={{ position: "absolute", top: "14px", left: "14px", background: "#FFFDF8", border: "1.5px solid #1E2A22", borderRadius: "4px", font: "700 13px/1 Figtree, sans-serif", padding: "6px 8px" }}>
              Ages 8+
            </span>
          </div>
          <div style={{ flex: "1 1 380px", minWidth: "0", display: "flex", flexDirection: "column", gap: "18px" }}>
            <h1 style={{ margin: "0", font: "600 clamp(32px, 4vw, 44px)/1.08 Fraunces, serif", color: "#1F3D2B" }}>
              Pocket telescope
            </h1>
            <p style={{ margin: "0", fontSize: "17px", lineHeight: "1.6", color: "#3F4A41" }}>
              Brass-look tube, 8× zoom, fits a coat pocket. Comes with a card of easy things to find in the night sky.
            </p>
            <div style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
              <span style={{ font: "600 30px/1 Fraunces, serif" }}>
                {v.total}
                {" "}
                <span style={{ font: "600 14px 'Work Sans'", color: "#5A6359" }}>
                  CCD
                </span>
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", border: "1px solid #B9AE97", borderRadius: "999px" }}>
                <button aria-label="Fewer" style={{ width: "44px", height: "44px", border: "0", background: "none", fontSize: "20px", cursor: "pointer" }}>
                  −
                </button>
                <span style={{ minWidth: "24px", textAlign: "center", fontWeight: "600" }}>
                  {v.qty}
                </span>
                <button aria-label="More" style={{ width: "44px", height: "44px", border: "0", background: "none", fontSize: "20px", cursor: "pointer" }}>
                  +
                </button>
              </span>
              <span style={{ font: "700 10px/1 Figtree", letterSpacing: ".08em", textTransform: "uppercase", border: "1px dashed #B9AE97", padding: "4px 6px", borderRadius: "4px", color: "#5A6359" }}>
                Testnet
              </span>
            </div>
            <div role="group" aria-label="Preview state" style={{ display: "flex", gap: "6px", flexWrap: "wrap", fontSize: "13px", alignItems: "center" }}>
              <span style={{ color: "#5A6359" }}>
                Preview:
              </span>
              {(v.tabs ?? []).map((t, i0) => (
                <Fragment key={i0}>
                  <button type="button" aria-pressed={t.on} onClick={t.pick} style={{ minHeight: "32px", padding: "0 12px", borderRadius: "999px", border: "1px solid #1F3D2B", background: t.bg, color: t.fg, font: "600 13px 'Work Sans'", cursor: "pointer" }}>
                    {t.label}
                  </button>
                </Fragment>
              ))}
            </div>
            <section style={{ background: "#FFFDF8", border: "1px solid #D8CFBC", borderRadius: "14px", padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }} aria-live="polite">
              {v.is.pay ? (
                <>
                  <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                    <strong style={{ fontSize: "17px" }}>
                      Pay with your agent
                    </strong>
                    <p style={{ margin: "0", fontSize: "14px", color: "#5A6359" }}>
                      Scan the agent’s QR, or let the agent send its badge. We’ll check it with JellyBean before charging.
                    </p>
                    <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                      <button onClick={v.go.sold} style={{ flex: "1", minHeight: "52px", borderRadius: "999px", border: "0", background: "#1F3D2B", color: "#F4EFE4", font: "600 16px 'Work Sans'", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "10px", cursor: "pointer" }}>
                        <span className="ic i-qr" aria-hidden="true"></span>
                        Pay with your agent
                      </button>
                    </div>
                    <div style={{ display: "flex", gap: "8px", alignItems: "center", fontSize: "13px", color: "#5A6359" }}>
                      <span className="ic i-shield sm" aria-hidden="true"></span>
                      Checks: verified adult · age band · limit · not paused
                    </div>
                  </div>
                </>
              ) : null}
              {v.is.sold ? (
                <>
                  <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                      <span style={{ width: "44px", height: "44px", borderRadius: "50%", background: "#DCF2E6", color: "#12704F", display: "grid", placeItems: "center" }}>
                        <span className="ic i-check lg" aria-hidden="true"></span>
                      </span>
                      <div>
                        <strong style={{ fontSize: "18px" }}>
                          Sold — thank you!
                        </strong>
                        <div style={{ fontSize: "14px", color: "#5A6359" }}>
                          Paid 1.80 CCD by Agent #1628
                        </div>
                      </div>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "6px 16px", fontSize: "14px", background: "#F4EFE4", padding: "12px 14px", borderRadius: "10px" }}>
                      <span style={{ color: "#5A6359" }}>
                        Verified adult
                      </span>
                      <span style={{ textAlign: "right" }}>
                        Yes
                      </span>
                      <span style={{ color: "#5A6359" }}>
                        Age band
                      </span>
                      <span style={{ textAlign: "right" }}>
                        8–12 (item 8+)
                      </span>
                      <span style={{ color: "#5A6359" }}>
                        Limit
                      </span>
                      <span style={{ textAlign: "right" }}>
                        2.00 CCD
                      </span>
                    </div>
                    <div style={{ display: "flex", gap: "14px", flexWrap: "wrap" }}>
                      <a href="#" style={{ font: "500 12px 'JetBrains Mono', monospace", color: "#1F3D2B" }}>
                        ccd 5d2a…f81c ↗
                      </a>
                      <a href="#" style={{ font: "500 12px 'JetBrains Mono', monospace", color: "#1F3D2B" }}>
                        eth 0x3be…77d9 ↗
                      </a>
                    </div>
                  </div>
                </>
              ) : null}
              {v.is.refused ? (
                <>
                  <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                      <span style={{ width: "44px", height: "44px", borderRadius: "50%", background: "#FBE3E7", color: "#AF2440", display: "grid", placeItems: "center" }}>
                        <span className="ic i-x lg" aria-hidden="true"></span>
                      </span>
                      <div>
                        <strong style={{ fontSize: "18px" }}>
                          We can’t sell this to this agent
                        </strong>
                        <div style={{ fontSize: "14px", color: "#5A6359" }}>
                          Reason: over the agent’s limit
                        </div>
                      </div>
                    </div>
                    <p style={{ margin: "0", fontSize: "15px", lineHeight: "1.5" }}>
                      2 telescopes come to 3.60 CCD. This agent can spend up to 2.00 CCD per purchase. Nothing was charged, and the agent’s grown-up can see this.
                    </p>
                    <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                      <button onClick={v.go.pay} style={{ minHeight: "44px", padding: "0 18px", borderRadius: "999px", border: "1px solid #1F3D2B", background: "transparent", color: "#1F3D2B", font: "600 15px 'Work Sans'", cursor: "pointer" }}>
                        Buy just 1
                      </button>
                      <a href="#" style={{ alignSelf: "center", font: "500 12px 'JetBrains Mono', monospace", color: "#1F3D2B" }}>
                        record 9b11…0e4a ↗
                      </a>
                    </div>
                  </div>
                </>
              ) : null}
            </section>
          </div>
        </main>
      </div>
    </>
  );
}
