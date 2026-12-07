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
// What runs on Concordium testnet today, each with a record a visitor can open.
const TX = 'https://ccdexplorer.io/testnet/transaction/';
const BUILT = [
  {
    tag: 'Identity',
    title: 'An 18+ proof that reveals no birthdate',
    text: 'The parent’s wallet proves “over 18” in zero knowledge with Concordium Verify & Access. Our verifier then writes a record naming the parent’s account, and every agent points to it.',
    link: 'Open a proof record',
    href: `${TX}cda2d5debb500932d17c48a1c2c4c318e602328c1445bc88aa228075c1822418`,
  },
  {
    tag: 'Agent Registry',
    title: 'The rules live on the agent’s badge',
    text: 'Each agent is a token in the Concordium Agent Registry. Its age band, limit per purchase, paused switch and adult proof are stored on that token, so a shop needs nothing from us to read them.',
    link: 'Check Maya’s badge',
    href: '/check?badge=JyP9Vd7z2nNJMgAatVwM3',
  },
  {
    tag: 'x402 payments',
    title: 'Every payment says what it was for',
    text: 'Agents pay by x402 from their own account. Each payment carries a short memo, and our facilitator pays the network fee, only for registered agent wallets.',
    link: 'Open the agent’s account',
    href: 'https://ccdexplorer.io/testnet/account/4dpPfYsHApew3epYxJNdfPAnDJPgEAwnG3baWwouipvEV41obC',
  },
  {
    tag: 'Audit trail',
    title: 'A “no” is a record too',
    text: 'When a shop refuses, it signs the reason and the refusal is written to the agent’s own account, next to its payments. The parent’s timeline is read straight from chain.',
    link: 'Get refused in the demo shop',
    href: '/store',
  },
  {
    tag: 'Parent control',
    title: 'The parent’s wallet signs',
    text: 'A real family signs in with a Concordium wallet. Registering an agent, changing a rule, pausing and removing are signed there. Only the demo family’s keys are held by the server, so anyone can try it.',
    link: 'Sign in with a wallet',
    href: '/sign-in',
  },
  {
    tag: 'Second chain',
    title: 'The same adult, on Ethereum too',
    text: 'Each demo agent has an Ethereum key bound to its registry record. A shop on an EVM chain can trace that key to the same accountable adult and the same rules.',
    link: 'Open the binding',
    href: `${TX}91d4da78ef8d3f5f4751516cede698f3490c4d9707e7fb456d56369c39a8157f`,
  },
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
 * "Try the demo": opens the demo. A form post, so it works without JavaScript. Where the server has a
 * family passcode this is a private sandbox in which every transaction is simulated (see /sign-in/demo).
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
            <a href="#built">On chain</a>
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
            <h1>Their first money agent. Your rules.</h1>
            <p className="lead">A friendly AI agent that teaches your child about money, looks after their pocket money and shops for them, only inside the rules you set. Every shop checks those rules before it takes a payment, and you see every yes and every no.</p>
            <div className="lp-cta">
              <Link className="btn btn-light" href="/sign-in">Get started</Link>
              <TryDemo className="btn btn-clear" />
            </div>
            <p className="lp-fine">Live on Concordium testnet. Proving you’re over 18 never reveals your birthdate, and every payment in the demo is a real transaction you can open.</p>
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

      <section className="lp-sec" id="why" style={{ paddingBottom: 0 }}>
        <div className="lp-wrap">
          <h2>AI agents are starting to spend money. A child’s agent needs an adult who answers for it.</h2>
          <p className="sub">Today a shop cannot tell who is behind an agent, how old its user is, or what it is allowed to buy. JellyBean puts the answers on the agent’s public badge, where any shop can read them before it sells.</p>
          <div className="lp-facts">
            <span className="lp-fact"><span className="ic i-check sm" aria-hidden="true"></span>A verified adult is accountable</span>
            <span className="lp-fact"><span className="ic i-check sm" aria-hidden="true"></span>The child’s age band</span>
            <span className="lp-fact"><span className="ic i-check sm" aria-hidden="true"></span>A limit per purchase</span>
            <span className="lp-fact"><span className="ic i-check sm" aria-hidden="true"></span>Paused or active</span>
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
              <li><span className="ic i-check" aria-hidden="true"></span>Top up from a family jar. The agent can never spend more than its balance.</li>
              <li><span className="ic i-check" aria-hidden="true"></span>Your child earns by finishing money lessons and saves towards family goals.</li>
            </ul>
            <div className="lp-cta"><Link className="btn btn-primary" href="/parent">See the parent view</Link><Link className="btn btn-secondary" href="/kid">See the child view</Link></div>
          </div>
        </div>
      </section>

      <section className="lp-night lp-sec" id="shops">
        <div className="lp-wrap lp-duo">
          <div>
            <h2>For shops: one check before you take payment.</h2>
            <p className="sub">Put the guard in front of a priced route. It reads the agent’s badge and rules from the Concordium Agent Registry, takes the payment if they pass, and records a signed refusal if they don’t. You need no account with us and no access to our data.</p>
            <div className="lp-cta"><Link className="btn btn-primary" href="/merchants">Add the check</Link><Link className="btn btn-secondary" href="/store">Visit the demo shop</Link></div>
          </div>
          <pre className="lp-code" aria-label="Example code"><code><span className="k">import</span> {'{ sell }'} <span className="k">from</span> <span className="s">'@jellybean/guard'</span>;{'\n\n'}<span className="c">{'// Checks the badge and rules, then takes payment.'}</span>{'\n'}app.get(<span className="s">'/items/:id'</span>, sell({'\n'}  {'{ payTo, facilitatorUrl, signer }'},{'\n'}  (req) =&gt; catalogue.find(req.params.id),{'\n'}  (item) =&gt; deliver(item),{'\n'}));</code></pre>
        </div>
      </section>

      <section className="lp-sec" id="built" style={{ paddingBottom: 0 }}>
        <div className="lp-wrap">
          <h2>Built on Concordium. Every claim is a record you can open.</h2>
          <p className="sub">For hackathon judges and anyone who wants to check: this is what runs on testnet today.</p>
          <div className="lp-built">
            {BUILT.map((b) => (
              <article key={b.tag} className="lp-bcard">
                <span className="tag">{b.tag}</span>
                <h3>{b.title}</h3>
                <p>{b.text}</p>
                {b.href.startsWith('/')
                  ? <Link href={b.href}>{b.link} <span className="ic i-arrow sm" aria-hidden="true"></span></Link>
                  : <a href={b.href} target="_blank" rel="noreferrer">{b.link} <span className="ic i-external sm" aria-hidden="true"></span></a>}
              </article>
            ))}
          </div>
          <p className="lp-next"><strong>Not built yet:</strong> payments on Ethereum, a regulated stablecoin in place of test CCD, and agent keys held outside our server. The <a href="https://github.com/Evangel90/JellyBean/blob/main/docs/GO-LIVE.md" target="_blank" rel="noreferrer">go-live plan</a> covers each.</p>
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
          <a href="https://github.com/Evangel90/JellyBean" target="_blank" rel="noreferrer">Source code</a>
        </span>
      </footer>
    </div>
  );
}
