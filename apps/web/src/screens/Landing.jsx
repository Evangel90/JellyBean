'use client';
// Landing page. The hero shows the product's defining moment: a child's agent being told no at the
// till, kindly, with a record the parent can see. Below it, visitors can try the three checks themselves.
import Link from 'next/link';
import { useState } from 'react';
import '@/styles/landing.css';
import { Bean, Jar, Shield } from '@/components/art/Bean';
import { Logo } from '@/components/Logo';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useTheme } from '@/lib/theme';

// The example agent's rules, as a shop would read them from chain.
const RULES = { band: '8–12', minAge: 8, cap: 2 };
const ITEMS = [
  { id: 'book', name: 'Story book', note: 'Any age', price: 1, minAge: 0, color: 'grape', icon: 'i-book' },
  { id: 'game', name: 'Space game', note: 'Ages 13 and up', price: 1.5, minAge: 13, color: 'cherry', icon: 'i-play' },
  { id: 'console', name: 'Game console', note: 'Any age', price: 50, minAge: 0, color: 'sky', icon: 'i-gift' },
];
const TINT = { grape: ['#E7DEFF', '#5B2BE0'], cherry: ['#FFDCE5', '#C01F4A'], sky: ['#D6EDFF', '#0F6DB8'] };

function verdict(item) {
  const ageOk = item.minAge <= RULES.minAge;
  const capOk = item.price <= RULES.cap;
  return {
    ok: ageOk && capOk,
    title: ageOk && capOk ? 'Sold.' : !ageOk ? 'Refused: age limit.' : 'Refused: over the limit.',
    line: ageOk && capOk
      ? 'The agent pays, the shop delivers, and the payment lands in the parent’s timeline.'
      : 'Nothing is charged. The refusal and its reason are written on chain for the parent.',
    checks: [
      { ok: true, label: 'Verified adult behind the agent', value: 'Yes' },
      { ok: true, label: 'Agent is active', value: 'Not paused' },
      { ok: ageOk, label: item.minAge ? `Item is for ages ${item.minAge}+` : 'No age limit on this item', value: `Band ${RULES.band}` },
      { ok: capOk, label: `Price is ${item.price.toFixed(2)} CCD`, value: `Limit ${RULES.cap.toFixed(2)} CCD` },
    ],
  };
}

/**
 * "Try the demo": signs the visitor in as the demo family and opens it. A form post, so it works
 * without JavaScript; where the demo needs the family passcode the server sends them to /sign-in for it.
 */
function TryDemo({ className, style }) {
  return (
    <form method="post" action="/sign-in/demo" style={{ display: 'contents' }}>
      <input type="hidden" name="next" value="/parent" />
      <button type="submit" className={className} style={style}>Try the demo</button>
    </form>
  );
}

function Phone({ theme }) {
  return (
    <div className="lp-phone">
      <div className="jb child lp-screen" data-theme={theme}>
        <div className="row" style={{ gap: 10, marginBottom: 4 }}>
          <Bean color="tangerine" face size={44} />
          <div>
            <strong style={{ fontSize: 16, display: 'block', lineHeight: 1.2 }}>Bean</strong>
            <span style={{ fontSize: 13, color: 'var(--text-3)' }}>Maya’s money helper</span>
          </div>
        </div>
        <div className="bubble me">Can I buy the space game?</div>
        <div className="bubble agent">I asked the shop. That game is for ages 13 and up, so they said no.</div>
        <div className="refusal">
          <span className="ri"><span className="ic i-info" aria-hidden="true"></span></span>
          <div><h4>Not this time</h4><p>Space game is for 13+. You are in the 8–12 group.</p></div>
        </div>
        <div className="bubble agent">You have 4 beans. The story book costs 1. Want to look?</div>
      </div>
    </div>
  );
}

export default function Landing() {
  const theme = useTheme();
  const [picked, setPicked] = useState('game');
  const item = ITEMS.find((i) => i.id === picked);
  const v = verdict(item);

  return (
    <div className="jb lp" data-theme={theme}>
      <header className="lp-nav">
        <div className="lp-wrap">
          <Logo />
          <nav className="lp-links" aria-label="Sections">
            <a href="#try">Try it</a>
            <a href="#how">How it works</a>
            <a href="#parents">Parents</a>
            <a href="#shops">Shops</a>
          </nav>
          <ThemeToggle />
          <Link className="btn btn-light" href="/sign-in">Get started</Link>
        </div>
      </header>

      <section className="lp-hero">
        <span className="lp-blob" style={{ width: 520, height: 520, right: -160, top: -180 }}></span>
        <span className="lp-blob" style={{ width: 300, height: 300, left: -120, bottom: -140 }}></span>
        <div className="lp-wrap">
          <div>
            <h1>Pocket money with a grown-up behind it.</h1>
            <p className="lead">Every child gets a money agent that teaches, saves and shops. Every agent has a verified adult accountable for it, and shops check the rules before they take a payment.</p>
            <div className="lp-cta">
              <Link className="btn btn-light" href="/sign-in">Get started</Link>
              <TryDemo className="btn btn-clear" />
            </div>
            <p className="lp-fine">Running on Concordium testnet. Proving you’re over 18 never reveals your birthdate.</p>
          </div>
          <div className="lp-stage">
            <Bean color="honey" size={86} className="lp-float" style={{ left: '4%', top: '2%', '--r1': '-18deg', '--d': '120ms' }} />
            <Bean color="mint" size={64} className="lp-float" style={{ right: '6%', top: '0%', '--r1': '22deg', '--d': '260ms' }} />
            <Bean color="cherry" size={74} className="lp-float" style={{ left: '0%', bottom: '8%', '--r1': '28deg', '--d': '380ms' }} />
            <Bean color="sky" size={56} className="lp-float" style={{ right: '14%', bottom: '0%', '--r1': '-12deg', '--d': '480ms' }} />
            <div className="lp-phone-wrap">
              <Phone theme={theme} />
              <div className="lp-chip a">
                <span className="dot" style={{ background: '#D5F7EB', color: '#0A7A5C' }}><span className="ic i-shield" aria-hidden="true"></span></span>
                <span>Verified adult<small>Proof on chain, no birthdate</small></span>
              </div>
              <div className="lp-chip b">
                <span className="dot" style={{ background: '#FFE0E8', color: '#C01F4A' }}><span className="ic i-x" aria-hidden="true"></span></span>
                <span>Refused at the till<small>Age limit · sent to parent</small></span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="lp-sec" id="try">
        <div className="lp-wrap">
          <h2>Be the shop. Pick something Maya’s agent wants to buy.</h2>
          <p className="sub">Maya is in the 8–12 band and her parent set a limit of 2 CCD per purchase. A shop reads those rules from the agent’s badge and decides in a second.</p>
          <div className="lp-till">
            <div className="lp-items" role="group" aria-label="Items">
              {ITEMS.map((i) => (
                <button key={i.id} type="button" className="lp-item" aria-pressed={i.id === picked} onClick={() => setPicked(i.id)}>
                  <span className="art" style={{ background: TINT[i.color][0], color: TINT[i.color][1] }}><span className={`ic ${i.icon} lg`} aria-hidden="true"></span></span>
                  <span><strong>{i.name}</strong><span className="t-sm t-3">{i.note}</span></span>
                  <span className="price">{i.price.toFixed(2)} CCD</span>
                </button>
              ))}
              <p className="t-sm t-3" style={{ marginTop: 4 }}>This is a preview with made-up items. The <Link href="/store">demo shop</Link> does it with real testnet payments.</p>
            </div>
            <div className={`lp-verdict ${v.ok ? 'yes' : 'no'}`} aria-live="polite">
              <div className="row" style={{ gap: 14 }}>
                <Bean color={v.ok ? 'mint' : 'cherry'} face mood={v.ok ? 'happy' : 'oh'} size={72} />
                <h3>{v.title}</h3>
              </div>
              <ul className="lp-checks">
                {v.checks.map((c) => (
                  <li key={c.label} className={c.ok ? 'ok' : 'bad'}>
                    <span className={`ic ${c.ok ? 'i-check' : 'i-x'}`} aria-hidden="true"></span>
                    {c.label}
                    <span className="v">{c.value}</span>
                  </li>
                ))}
              </ul>
              <p style={{ color: 'var(--text-2)' }}>{v.line}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="lp-sec" id="how" style={{ paddingTop: 0 }}>
        <div className="lp-wrap">
          <h2>Set up in three steps.</h2>
          <div className="lp-steps">
            <article className="lp-step s1">
              <span className="n">1</span>
              <h3>Prove you’re an adult</h3>
              <p>Your Concordium wallet proves you are over 18 without showing your birthdate or your name.</p>
              <div className="pic"><Shield size={84} /><span className="lp-tag"><span className="ic i-check sm" aria-hidden="true"></span>Over 18: yes</span></div>
            </article>
            <article className="lp-step s2">
              <span className="n">2</span>
              <h3>Make an agent for each child</h3>
              <p>Choose an age band and a limit per purchase. You sign the rules and they are stored on a public chain.</p>
              <div className="pic"><Bean color="tangerine" face size={92} /><span className="lp-tag">Band 8–12</span><span className="lp-tag">Up to 2 CCD</span></div>
            </article>
            <article className="lp-step s3">
              <span className="n">3</span>
              <h3>Shops check before they sell</h3>
              <p>Inside the rules, the agent pays. Outside them, the shop says no and you see why.</p>
              <div className="pic"><Jar size={92} fill={9} /><span className="lp-tag"><span className="ic i-check sm" aria-hidden="true"></span>Sold</span><span className="lp-tag"><span className="ic i-x sm" aria-hidden="true"></span>Refused</span></div>
            </article>
          </div>
        </div>
      </section>

      <section className="lp-sec" id="parents" style={{ paddingTop: 0 }}>
        <div className="lp-wrap lp-duo">
          <div className="lp-ledger">
            <div className="tl">
              <div className="tl-row"><span className="tl-ico in"><span className="ic i-calendar" aria-hidden="true"></span></span><span className="tl-what">Allowance received</span><span className="tl-meta">Maya · Monday 08:00</span><span className="tl-right"><span className="amt pos">+5.00<span className="cur">CCD</span></span></span></div>
              <div className="tl-row"><span className="tl-ico out"><span className="ic i-bag" aria-hidden="true"></span></span><span className="tl-what">Bought · Story book</span><span className="tl-meta">Maya · Kite &amp; Pebble</span><span className="tl-right"><span className="amt neg">−1.00<span className="cur">CCD</span></span></span></div>
              <div className="tl-row"><span className="tl-ico no"><span className="ic i-x" aria-hidden="true"></span></span><span className="tl-what">Refused · Space game <span className="tl-reason">age limit</span></span><span className="tl-meta">Maya · Kite &amp; Pebble</span><span className="tl-right"><span className="xlink">77d2…e0f4</span></span></div>
              <div className="tl-row"><span className="tl-ico no"><span className="ic i-x" aria-hidden="true"></span></span><span className="tl-what">Refused · Game console <span className="tl-reason">over the limit</span></span><span className="tl-meta">Maya · Kite &amp; Pebble</span><span className="tl-right"><span className="xlink">9a04…5c1d</span></span></div>
            </div>
          </div>
          <div>
            <h2>See every yes and every no.</h2>
            <p className="sub">Payments, top-ups and refusals land in one timeline, each linked to its public record.</p>
            <ul className="lp-list">
              <li><span className="ic i-check" aria-hidden="true"></span>Pause an agent with one tap; every shop refuses until you resume.</li>
              <li><span className="ic i-check" aria-hidden="true"></span>Change the spending limit or age band with one signature.</li>
              <li><span className="ic i-check" aria-hidden="true"></span>Top up from a family jar. The balance is the budget.</li>
            </ul>
            <div className="lp-cta"><Link className="btn btn-primary" href="/parent">See the parent view</Link><Link className="btn btn-secondary" href="/kid">See the child view</Link></div>
          </div>
        </div>
      </section>

      <section className="lp-night lp-sec" id="shops">
        <div className="lp-wrap lp-duo">
          <div>
            <h2>For shops: one check before you take payment.</h2>
            <p className="sub">Put the guard in front of a priced route. It reads the agent’s badge and rules from the Concordium Agent Registry, takes the payment if they pass, and records a signed refusal if they don’t.</p>
            <div className="lp-cta"><Link className="btn btn-primary" href="/merchants">Add the check</Link><Link className="btn btn-secondary" href="/store">Visit the demo shop</Link></div>
          </div>
          <pre className="lp-code" aria-label="Example code"><code><span className="k">import</span> {'{ sell }'} <span className="k">from</span> <span className="s">'@jellybean/guard'</span>;{'\n\n'}<span className="c">{'// Checks the badge and rules, then takes payment.'}</span>{'\n'}app.get(<span className="s">'/items/:id'</span>, sell({'\n'}  {'{ payTo, facilitatorUrl, signer }'},{'\n'}  (req) =&gt; catalogue.find(req.params.id),{'\n'}  (item) =&gt; deliver(item),{'\n'}));</code></pre>
        </div>
      </section>

      <section className="lp-sec">
        <div className="lp-wrap lp-privacy">
          <Bean color="sky" face mood="wink" size={180} rotate={-6} />
          <div>
            <h2>To us, a child is a first name, a bean and an age band.</h2>
            <p className="sub">Nothing personal goes on chain, and shops never learn who is behind a badge.</p>
            <div className="lp-facts">
              <span className="lp-fact"><span className="ic i-check sm" aria-hidden="true"></span>First name</span>
              <span className="lp-fact"><span className="ic i-check sm" aria-hidden="true"></span>Bean avatar</span>
              <span className="lp-fact"><span className="ic i-check sm" aria-hidden="true"></span>Age band</span>
              <span className="lp-fact no">Photo</span>
              <span className="lp-fact no">Birthdate</span>
              <span className="lp-fact no">Surname</span>
              <span className="lp-fact no">Location</span>
            </div>
          </div>
        </div>
      </section>

      <section className="lp-close">
        <Bean color="grape" size={120} style={{ position: 'absolute', left: '4%', top: '12%' }} rotate={-20} />
        <Bean color="honey" size={90} style={{ position: 'absolute', right: '6%', bottom: '14%' }} rotate={24} />
        <h2>Give their first agent a grown-up.</h2>
        <div className="lp-cta" style={{ position: 'relative' }}>
          <Link className="btn btn-dark" href="/sign-in?next=%2Fparent%2Fagents%2Fnew">Get started</Link>
          <TryDemo className="btn btn-light" style={{ background: '#fff', color: '#1B1340' }} />
        </div>
      </section>

      <footer className="lp-foot">
        <span>JellyBean · built for the Concordium Trusted Agents hackathon</span>
        <span style={{ marginLeft: 'auto', display: 'flex', gap: 22, flexWrap: 'wrap' }}>
          <Link href="/check">Check a badge</Link>
          <Link href="/merchants">For shops</Link>
          <Link href="/store">Demo shop</Link>
        </span>
      </footer>
    </div>
  );
}
