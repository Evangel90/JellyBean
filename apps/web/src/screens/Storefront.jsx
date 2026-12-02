'use client';
// Kite & Pebble's shop window. The products come live from the shop's own catalogue.
import Link from 'next/link';
import { ageLabel, lookOf } from '@/components/shop/catalogue';
import { ccd, useApi } from '@/lib/live';

const INK = '#1F3D2B';
const RUST = '#B5532E';
const LINE = '#D8CFBC';
const SOFT = '#5A6359';

export default function Storefront() {
  const { data, error, loading, reload } = useApi('/shops/outside/items');
  const items = data?.items ?? [];

  return (
    <div style={{ width: '100%', minHeight: '100dvh', display: 'flex', flexDirection: 'column', background: '#F4EFE4', color: '#1E2A22', fontFamily: "'Work Sans', system-ui, sans-serif" }}>
      <div style={{ background: INK, color: '#F4EFE4', textAlign: 'center', padding: '8px 16px', fontSize: 13 }}>
        {'Kids can pay with their JellyBean agent · '}
        <Link href="/" style={{ color: 'inherit', textDecoration: 'underline' }}>how it works</Link>
        {' · test network'}
      </div>
      <header style={{ display: 'flex', alignItems: 'center', gap: 24, padding: '20px clamp(16px, 4vw, 56px)', borderBottom: `1px solid ${LINE}`, flexWrap: 'wrap' }}>
        <Link href="/store" style={{ font: '700 28px/1 Fraunces, serif', color: INK, textDecoration: 'none', letterSpacing: '-.01em' }}>
          {'Kite '}<span style={{ color: RUST }}>&amp;</span>{' Pebble'}
        </Link>
        <span style={{ marginLeft: 'auto', font: '700 10px/1 Figtree, sans-serif', letterSpacing: '.08em', textTransform: 'uppercase', border: '1px dashed #B9AE97', padding: '4px 6px', borderRadius: 4, color: SOFT }}>Testnet</span>
      </header>

      <section style={{ maxWidth: 1240, width: '100%', boxSizing: 'border-box', margin: '0 auto', padding: '48px clamp(16px, 4vw, 56px) 24px', display: 'flex', flexWrap: 'wrap', gap: 32, alignItems: 'flex-end' }}>
        <div style={{ flex: '1 1 420px' }}>
          <p style={{ margin: '0 0 8px', fontSize: 14, letterSpacing: '.12em', textTransform: 'uppercase', color: RUST, fontWeight: 600 }}>Winter list</p>
          <h1 style={{ margin: 0, font: '600 clamp(36px, 5vw, 60px)/1.04 Fraunces, serif', letterSpacing: '-.02em', color: INK }}>Small shop, curious things.</h1>
        </div>
        <div style={{ flex: '1 1 320px', display: 'flex', gap: 14, alignItems: 'center', background: '#FFFDF8', border: `1px solid ${LINE}`, borderRadius: 14, padding: 16 }}>
          <span style={{ width: 44, height: 44, borderRadius: '50%', background: '#E9E3FF', display: 'grid', placeItems: 'center', flex: 'none' }}>
            <svg viewBox="0 0 64 64" width="30" aria-hidden="true">
              <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="#7B5CF0"></path>
            </svg>
          </span>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>We check every agent’s badge before we sell. If it isn’t right for the buyer, we’ll say why — and nothing is charged.</p>
        </div>
      </section>

      <section style={{ flex: 1, maxWidth: 1240, width: '100%', boxSizing: 'border-box', margin: '0 auto', padding: '16px clamp(16px, 4vw, 56px) 64px' }} aria-live="polite">
        {error ? (
          <div role="alert" style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center', background: '#FFFDF8', border: `1px solid ${LINE}`, borderRadius: 14, padding: 20, marginBottom: 24 }}>
            <span className="ic i-alert" aria-hidden="true" style={{ color: RUST }}></span>
            <div style={{ flex: '1 1 260px' }}>
              <strong>{items.length ? 'We couldn’t refresh the shelves.' : 'We couldn’t load the shelves just now.'}</strong>
              <div style={{ fontSize: 14, color: SOFT }}>{error.message}. Nothing is wrong with your agent; please try again in a moment.</div>
            </div>
            <button type="button" onClick={reload} disabled={loading} style={{ minHeight: 44, padding: '0 18px', borderRadius: 999, border: `1px solid ${INK}`, background: 'transparent', color: INK, font: "600 15px 'Work Sans', sans-serif", cursor: 'pointer' }}>
              {loading ? 'Trying…' : 'Try again'}
            </button>
          </div>
        ) : null}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 24 }}>
          {loading && !data
            ? [0, 1, 2, 3].map((n) => (
                <div key={n} aria-hidden="true" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ aspectRatio: '1', borderRadius: 6, background: '#EAE3D3' }}></div>
                  <div style={{ height: 20, width: '70%', borderRadius: 4, background: '#EAE3D3' }}></div>
                  <div style={{ height: 14, width: '45%', borderRadius: 4, background: '#EAE3D3' }}></div>
                </div>
              ))
            : items.map((item) => {
                const look = lookOf(item.id, 'store');
                return (
                  <Link key={item.id} href={`/store/product?item=${encodeURIComponent(item.id)}`} style={{ display: 'flex', flexDirection: 'column', gap: 10, textDecoration: 'none', color: 'inherit' }}>
                    <div style={{ aspectRatio: '1', borderRadius: 6, background: look.bg, display: 'grid', placeItems: 'center', position: 'relative' }}>
                      <span className={`ic ${look.icon}`} aria-hidden="true" style={{ width: 64, height: 64, color: look.fg }}></span>
                      <span aria-label={item.minAge ? `Ages ${item.minAge} and up` : 'All ages'} style={{ position: 'absolute', top: 10, left: 10, background: '#FFFDF8', border: '1.5px solid #1E2A22', borderRadius: 4, font: '700 12px/1 Figtree, sans-serif', padding: '5px 7px' }}>
                        {ageLabel(item.minAge)}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}>
                      <span style={{ font: '600 18px/1.25 Fraunces, serif', color: INK }}>{item.name}</span>
                      <span style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                        {ccd(item.priceMicroCcd)} <span style={{ fontSize: 12, color: SOFT }}>CCD</span>
                      </span>
                    </div>
                    {item.note ? <span style={{ fontSize: 14, color: SOFT }}>{item.note}</span> : null}
                  </Link>
                );
              })}
        </div>
        {loading && !data ? <p role="status" style={{ margin: '20px 0 0', fontSize: 14, color: SOFT }}>Fetching today’s shelves…</p> : null}
        {data && !items.length ? <p style={{ margin: 0, color: SOFT }}>The shelves are empty today.</p> : null}
      </section>

      <footer style={{ borderTop: `1px solid ${LINE}`, padding: '24px clamp(16px, 4vw, 56px)', display: 'flex', gap: 16, justifyContent: 'space-between', flexWrap: 'wrap', fontSize: 14, color: SOFT }}>
        <span>Kite &amp; Pebble · independent since 2009</span>
        <span className="row" style={{ gap: 8 }}>
          <span className="ic i-shield sm" aria-hidden="true"></span>
          Agent payments checked by JellyBean
        </span>
      </footer>
    </div>
  );
}
