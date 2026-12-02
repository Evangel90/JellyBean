'use client';
// GENERATED from design/Storefront.dc.html. Remove this line once you edit the file by hand, so a re-import leaves it alone.
import Link from 'next/link';
import { Fragment } from 'react';
import { DCLogic, useDC } from '@/lib/dc';

class Logic extends DCLogic {
  renderVals() {
    const items = [
      { name: 'Pocket telescope', price: '1.80', age: '8+', icon: 'i-search', bg: '#E4E9DE', fg: '#1F3D2B', note: 'Brass-look, 8× zoom' },
      { name: 'Kite kit', price: '1.80', age: '6+', icon: 'i-play', bg: '#F2DCCF', fg: '#B5532E', note: 'Build and fly' },
      { name: 'Comic pack', price: '2.00', age: '8+', icon: 'i-book', bg: '#E8E1F2', fg: '#4B3A84', note: 'Three issues' },
      { name: 'Puzzle box', price: '3.00', age: '8+', icon: 'i-gift', bg: '#F1E6C9', fg: '#7A5A12', note: '500 pieces, a map' },
      { name: 'Bug hotel', price: '1.20', age: '6+', icon: 'i-home', bg: '#E4E9DE', fg: '#1F3D2B', note: 'For the garden' },
      { name: 'Detective novel', price: '1.50', age: '13+', icon: 'i-book', bg: '#DDE4EA', fg: '#2D4A62', note: 'Young adult' },
      { name: 'Seed bombs', price: '0.80', age: '6+', icon: 'i-target', bg: '#F2DCCF', fg: '#B5532E', note: 'Wildflowers, set of 6' },
      { name: 'Star map', price: '1.00', age: '6+', icon: 'i-target', bg: '#DDE4EA', fg: '#2D4A62', note: 'Glows in the dark' }
    ];
    return { items };
  }
}

export default function Storefront(props) {
  const v = useDC(Logic, props);
  return (
    <>
      <div style={{ width: "100%", background: "#F4EFE4", color: "#1E2A22", fontFamily: "'Work Sans', system-ui, sans-serif", containerType: "inline-size" }}>
        <div style={{ background: "#1F3D2B", color: "#F4EFE4", textAlign: "center", padding: "8px 16px", fontSize: "13px" }}>
          {"Kids can pay with their JellyBean agent · "}
          <span style={{ textDecoration: "underline" }}>
            how it works
          </span>
          {" · test network"}
        </div>
        <header style={{ display: "flex", alignItems: "center", gap: "24px", padding: "20px clamp(16px, 4vw, 56px)", borderBottom: "1px solid #D8CFBC", flexWrap: "wrap" }}>
          <Link href="/store" style={{ font: "700 28px/1 Fraunces, serif", color: "#1F3D2B", textDecoration: "none", letterSpacing: "-.01em" }}>
            {"Kite "}
            <span style={{ color: "#B5532E" }}>
              {"&"}
            </span>
            {" Pebble"}
          </Link>
          <nav style={{ display: "flex", gap: "20px", flexWrap: "wrap", fontSize: "15px" }} aria-label="Shop sections">
            <a href="#" style={{ color: "#1E2A22" }}>
              Books
            </a>
            <a href="#" style={{ color: "#1E2A22" }}>
              Outdoor
            </a>
            <a href="#" style={{ color: "#1E2A22" }}>
              Puzzles
            </a>
            <a href="#" style={{ color: "#1E2A22" }}>
              Science
            </a>
          </nav>
          <a href="#" style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "999px", background: "#1F3D2B", color: "#F4EFE4", textDecoration: "none", fontWeight: "600" }}>
            <span className="ic i-bag" aria-hidden="true"></span>
            Basket · 0
          </a>
        </header>
        <section style={{ maxWidth: "1240px", margin: "0 auto", padding: "48px clamp(16px, 4vw, 56px) 24px", display: "flex", flexWrap: "wrap", gap: "32px", alignItems: "flex-end" }}>
          <div style={{ flex: "1 1 420px" }}>
            <p style={{ margin: "0 0 8px", fontSize: "14px", letterSpacing: ".12em", textTransform: "uppercase", color: "#B5532E", fontWeight: "600" }}>
              Winter list
            </p>
            <h1 style={{ margin: "0", font: "600 clamp(36px, 5vw, 60px)/1.04 Fraunces, serif", letterSpacing: "-.02em", color: "#1F3D2B" }}>
              Small shop, curious things.
            </h1>
          </div>
          <div style={{ flex: "1 1 320px", display: "flex", gap: "14px", alignItems: "center", background: "#FFFDF8", border: "1px solid #D8CFBC", borderRadius: "14px", padding: "16px" }}>
            <span style={{ width: "44px", height: "44px", borderRadius: "50%", background: "#E9E3FF", display: "grid", placeItems: "center", flex: "none" }}>
              <svg viewBox="0 0 64 64" width="30" aria-hidden="true">
                <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="#7B5CF0"></path>
              </svg>
            </span>
            <p style={{ margin: "0", fontSize: "14px", lineHeight: "1.5" }}>
              We check every agent’s badge before we sell. If it isn’t right for the buyer, we’ll say why — and nothing is charged.
            </p>
          </div>
        </section>
        <section style={{ maxWidth: "1240px", margin: "0 auto", padding: "16px clamp(16px, 4vw, 56px) 64px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "24px" }}>
            {(v.items ?? []).map((p, i0) => (
              <Fragment key={i0}>
                <Link href="/store/product" style={{ display: "flex", flexDirection: "column", gap: "10px", textDecoration: "none", color: "inherit" }}>
                  <div style={{ aspectRatio: "1", borderRadius: "6px", background: p.bg, display: "grid", placeItems: "center", position: "relative" }}>
                    <span className={`ic ${p.icon}`} aria-hidden="true" style={{ width: "64px", height: "64px", color: p.fg }}></span>
                    <span style={{ position: "absolute", top: "10px", left: "10px", background: "#FFFDF8", border: "1.5px solid #1E2A22", borderRadius: "4px", font: "700 12px/1 Figtree, sans-serif", padding: "5px 7px" }}>
                      {p.age}
                    </span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: "8px", alignItems: "baseline" }}>
                    <span style={{ font: "600 18px/1.25 Fraunces, serif", color: "#1F3D2B" }}>
                      {p.name}
                    </span>
                    <span style={{ fontWeight: "600", whiteSpace: "nowrap" }}>
                      {p.price}
                      {" "}
                      <span style={{ fontSize: "12px", color: "#5A6359" }}>
                        CCD
                      </span>
                    </span>
                  </div>
                  <span style={{ fontSize: "14px", color: "#5A6359" }}>
                    {p.note}
                  </span>
                </Link>
              </Fragment>
            ))}
          </div>
        </section>
        <footer style={{ borderTop: "1px solid #D8CFBC", padding: "24px clamp(16px, 4vw, 56px)", display: "flex", gap: "16px", justifyContent: "space-between", flexWrap: "wrap", fontSize: "14px", color: "#5A6359" }}>
          <span>
            {"Kite & Pebble · independent since 2009"}
          </span>
          <span className="row" style={{ gap: "8px" }}>
            <span className="ic i-shield sm" aria-hidden="true"></span>
            Agent payments checked by JellyBean
          </span>
        </footer>
      </div>
    </>
  );
}
