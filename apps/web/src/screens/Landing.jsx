'use client';
// GENERATED from design/Landing.dc.html. Remove this line once you edit the file by hand, so a re-import leaves it alone.
import Link from 'next/link';
import { DCLogic, useDC } from '@/lib/dc';

class Logic extends DCLogic {
  renderVals() { return { theme: this.props.theme ?? 'light' }; }
}

export default function Landing(props) {
  const v = useDC(Logic, props);
  return (
    <>
      <div className="jb" data-theme={v.theme} style={{ width: "100%" }}>
        <nav style={{ display: "flex", alignItems: "center", gap: "24px", padding: "18px clamp(16px, 4vw, 56px)", borderBottom: "1px solid var(--border)", flexWrap: "wrap" }}>
          <a className="logo" href="#">
            <span className="avatar av-grape" style={{ width: "36px", height: "36px" }}>
              <svg viewBox="0 0 64 64" aria-hidden="true">
                <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                <circle cx="26" cy="32" r="3.2" fill="#1C1A2B"></circle>
                <circle cx="40" cy="32" r="3.2" fill="#1C1A2B"></circle>
                <path d="M28 41q5 4 10 0" stroke="#1C1A2B" strokeWidth="2.6" fill="none" strokeLinecap="round"></path>
              </svg>
            </span>
            JellyBean
          </a>
          <div className="row hide-narrow" style={{ gap: "24px", marginLeft: "16px" }}>
            <a href="#how" className="t-sm" style={{ color: "var(--text-2)", textDecoration: "none", fontWeight: "600" }}>
              How it works
            </a>
            <a href="#parents" className="t-sm" style={{ color: "var(--text-2)", textDecoration: "none", fontWeight: "600" }}>
              Parents
            </a>
            <a href="#merchants" className="t-sm" style={{ color: "var(--text-2)", textDecoration: "none", fontWeight: "600" }}>
              Merchants
            </a>
            <Link href="/check" className="t-sm" style={{ color: "var(--text-2)", textDecoration: "none", fontWeight: "600" }}>
              Check a badge
            </Link>
          </div>
          <div className="row" style={{ marginLeft: "auto", gap: "8px" }}>
            <a className="btn btn-ghost hide-phone" href="#">
              Sign in
            </a>
            <Link className="btn btn-primary" href="/parent/onboarding">
              Get started
            </Link>
          </div>
        </nav>
        <section style={{ maxWidth: "1240px", margin: "0 auto", padding: "clamp(40px, 7vw, 96px) clamp(16px, 4vw, 56px)", display: "flex", flexWrap: "wrap", gap: "56px", alignItems: "center" }}>
          <div style={{ flex: "1 1 460px", display: "flex", flexDirection: "column", gap: "24px", minWidth: "0" }}>
            <span className="pill pill-verified" style={{ alignSelf: "flex-start" }}>
              <span className="ic i-shield" aria-hidden="true"></span>
              A verified adult behind every agent
            </span>
            <h1 className="t-display">
              Pocket money that teaches — and can’t go rogue.
            </h1>
            <p className="t-lead" style={{ maxWidth: "540px" }}>
              Each child gets an AI money agent that teaches, rewards and buys within the rules you set. Shops check those rules before they take a payment, so “no” happens at the till, not on your statement.
            </p>
            <div className="row wrap">
              <Link className="btn btn-primary" href="/parent/onboarding">
                {"Set up your family "}
                <span className="ic i-arrow" aria-hidden="true"></span>
              </Link>
              <a className="btn btn-secondary" href="#how">
                See how it works
              </a>
            </div>
            <p className="t-xs t-3">
              Free while in testnet. You’ll need a Concordium wallet to prove you’re over 18 — we never see your birthdate.
            </p>
          </div>
          <div style={{ flex: "1 1 420px", minWidth: "0", position: "relative", display: "flex", flexDirection: "column", gap: "14px" }}>
            <div className="jb child" data-theme={v.theme} style={{ borderRadius: "32px", padding: "24px", display: "flex", flexDirection: "column", gap: "14px", border: "1px solid var(--border)", boxShadow: "var(--shadow-2)" }}>
              <div className="row" style={{ gap: "12px" }}>
                <span className="avatar lg av-grape">
                  <svg viewBox="0 -4 64 68" aria-hidden="true">
                    <path d="M33 9q2-7 7-8" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round"></path>
                    <circle cx="41" cy="1" r="3" fill="currentColor"></circle>
                    <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                    <circle cx="26" cy="32" r="3.2" fill="#1C1A2B"></circle>
                    <circle cx="40" cy="32" r="3.2" fill="#1C1A2B"></circle>
                    <path d="M28 41q5 4 10 0" stroke="#1C1A2B" strokeWidth="2.6" fill="none" strokeLinecap="round"></path>
                  </svg>
                </span>
                <div>
                  <strong>
                    Bean
                  </strong>
                  <div className="t-sm t-3">
                    Maya’s money agent
                  </div>
                </div>
              </div>
              <div className="bubble me">
                Can I buy the space game?
              </div>
              <div className="bubble agent">
                That game is for ages 13 and up, so the shop said no. Want to look at the story books instead?
              </div>
              <div className="refusal">
                <span className="ri">
                  <span className="ic i-info lg" aria-hidden="true"></span>
                </span>
                <div>
                  <h4 style={{ fontSize: "17px" }}>
                    Not this time
                  </h4>
                  <p style={{ fontSize: "15px" }}>
                    Space game is for 13+. You are in the 8–12 group.
                  </p>
                </div>
              </div>
            </div>
            <div className="card row" style={{ gap: "12px", alignSelf: "flex-end", maxWidth: "380px", boxShadow: "var(--shadow-2)" }}>
              <span className="tl-ico no">
                <span className="ic i-x" aria-hidden="true"></span>
              </span>
              <div className="grow">
                <div className="t-sm" style={{ fontWeight: "650" }}>
                  Refused · Space game
                </div>
                <div className="t-xs t-3">
                  Age limit · recorded on chain
                </div>
              </div>
              <a className="xlink" href="#">
                {"77d2…e0f4 "}
                <span className="ic i-external" aria-hidden="true"></span>
              </a>
            </div>
          </div>
        </section>
        <section style={{ background: "var(--surface)", borderBlock: "1px solid var(--border)" }}>
          <div style={{ maxWidth: "1240px", margin: "0 auto", padding: "72px clamp(16px, 4vw, 56px)", display: "flex", flexDirection: "column", gap: "32px" }}>
            <div className="col" style={{ gap: "10px", maxWidth: "720px" }}>
              <span className="t-label">
                The problem
              </span>
              <h2 className="t-h2">
                Kids are about to have agents that can spend. Nobody can tell who’s accountable.
              </h2>
            </div>
            <div className="g3">
              <div className="col" style={{ gap: "8px" }}>
                <span className="ic i-alert lg" aria-hidden="true" style={{ color: "var(--accent-ink)" }}></span>
                <h3 className="t-h4">
                  Shops can’t see an age
                </h3>
                <p className="t-2 t-sm">
                  A payment from a bot looks the same whether it belongs to a 9-year-old or a 40-year-old.
                </p>
              </div>
              <div className="col" style={{ gap: "8px" }}>
                <span className="ic i-users lg" aria-hidden="true" style={{ color: "var(--accent-ink)" }}></span>
                <h3 className="t-h4">
                  Parents find out too late
                </h3>
                <p className="t-2 t-sm">
                  Limits live in app settings that shops never read. The first sign of trouble is the statement.
                </p>
              </div>
              <div className="col" style={{ gap: "8px" }}>
                <span className="ic i-lock lg" aria-hidden="true" style={{ color: "var(--accent-ink)" }}></span>
                <h3 className="t-h4">
                  Proving age leaks data
                </h3>
                <p className="t-2 t-sm">
                  Most age checks copy an ID document. JellyBean proves “over 18” and nothing else.
                </p>
              </div>
            </div>
          </div>
        </section>
        <section id="how" style={{ maxWidth: "1240px", margin: "0 auto", padding: "80px clamp(16px, 4vw, 56px)", display: "flex", flexDirection: "column", gap: "36px" }}>
          <div className="col" style={{ gap: "10px" }}>
            <span className="t-label">
              How it works
            </span>
            <h2 className="t-h2">
              Three steps. About five minutes.
            </h2>
          </div>
          <div className="g3">
            <div className="card pad-lg col" style={{ gap: "14px" }}>
              <span className="avatar" style={{ "--av-bg": "var(--brand-soft)", color: "var(--brand-ink)", font: "700 20px var(--font-display)" }}>
                1
              </span>
              <h3 className="t-h3">
                Prove you’re an adult
              </h3>
              <p className="t-2">
                Your Concordium wallet makes a zero-knowledge proof that you’re over 18. No birthdate leaves your phone.
              </p>
              <span className="pill pill-verified" style={{ alignSelf: "flex-start" }}>
                <span className="ic i-shield" aria-hidden="true"></span>
                Verified adult
              </span>
            </div>
            <div className="card pad-lg col" style={{ gap: "14px" }}>
              <span className="avatar" style={{ "--av-bg": "var(--brand-soft)", color: "var(--brand-ink)", font: "700 20px var(--font-display)" }}>
                2
              </span>
              <h3 className="t-h3">
                Create an agent per child
              </h3>
              <p className="t-2">
                Pick an age band, a limit per purchase and a weekly allowance. You sign the rules; they live on a public chain.
              </p>
              <div className="row wrap" style={{ gap: "6px" }}>
                <span className="age">
                  8–12
                </span>
                <span className="hash">
                  ≤ 2 CCD / buy
                </span>
                <span className="hash">
                  5 CCD / week
                </span>
              </div>
            </div>
            <div className="card pad-lg col" style={{ gap: "14px" }}>
              <span className="avatar" style={{ "--av-bg": "var(--brand-soft)", color: "var(--brand-ink)", font: "700 20px var(--font-display)" }}>
                3
              </span>
              <h3 className="t-h3">
                Shops check before they sell
              </h3>
              <p className="t-2">
                Any shop reads the agent’s badge. Inside the rules: sold. Outside: refused, with a reason you can see.
              </p>
              <div className="row wrap" style={{ gap: "6px" }}>
                <span className="pill pill-active">
                  <span className="ic i-check" aria-hidden="true"></span>
                  Sold
                </span>
                <span className="pill pill-revoked">
                  <span className="ic i-x" aria-hidden="true"></span>
                  Refused · over limit
                </span>
              </div>
            </div>
          </div>
        </section>
        <section id="parents" style={{ maxWidth: "1240px", margin: "0 auto", padding: "0 clamp(16px, 4vw, 56px) 80px" }}>
          <div className="split" style={{ gap: "48px", alignItems: "center" }}>
            <div className="card" style={{ padding: "8px 20px" }}>
              <div className="tl">
                <div className="tl-row">
                  <span className="tl-ico in">
                    <span className="ic i-calendar" aria-hidden="true"></span>
                  </span>
                  <span className="tl-what">
                    Allowance received
                  </span>
                  <span className="tl-meta">
                    Maya · Bean · Mon 08:00
                  </span>
                  <span className="tl-right">
                    <span className="amt pos">
                      +5.00
                      <span className="cur">
                        CCD
                      </span>
                    </span>
                  </span>
                </div>
                <div className="tl-row">
                  <span className="tl-ico in">
                    <span className="ic i-gift" aria-hidden="true"></span>
                  </span>
                  <span className="tl-what">
                    Lesson reward · Needs and wants
                  </span>
                  <span className="tl-meta">
                    Maya · Bean · Mon 16:42
                  </span>
                  <span className="tl-right">
                    <span className="amt pos">
                      +0.50
                      <span className="cur">
                        CCD
                      </span>
                    </span>
                  </span>
                </div>
                <div className="tl-row">
                  <span className="tl-ico out">
                    <span className="ic i-bag" aria-hidden="true"></span>
                  </span>
                  <span className="tl-what">
                    Bought · Story book
                  </span>
                  <span className="tl-meta">
                    Maya · Bean · Family shop
                  </span>
                  <span className="tl-right">
                    <span className="amt neg">
                      −1.00
                      <span className="cur">
                        CCD
                      </span>
                    </span>
                  </span>
                </div>
                <div className="tl-row">
                  <span className="tl-ico no">
                    <span className="ic i-x" aria-hidden="true"></span>
                  </span>
                  <span className="tl-what">
                    {"Refused · Game console "}
                    <span className="tl-reason">
                      — over the limit
                    </span>
                  </span>
                  <span className="tl-meta">
                    Maya · Bean · Family shop
                  </span>
                  <span className="tl-right">
                    <span className="amt void">
                      50.00
                      <span className="cur">
                        CCD
                      </span>
                    </span>
                  </span>
                </div>
              </div>
            </div>
            <div className="col" style={{ gap: "16px" }}>
              <span className="t-label">
                For parents
              </span>
              <h2 className="t-h2">
                See every yes and every no.
              </h2>
              <p className="t-lead">
                Purchases, rewards, allowance and refusals land in one timeline, each with a link to the public record. Pause an agent in one tap. Change a rule with one signature.
              </p>
              <ul className="col" style={{ gap: "10px", padding: "0", margin: "0", listStyle: "none" }}>
                <li className="row" style={{ alignItems: "flex-start" }}>
                  <span className="ic i-check" aria-hidden="true" style={{ color: "var(--pos)" }}></span>
                  Weekly allowance from a family treasury
                </li>
                <li className="row" style={{ alignItems: "flex-start" }}>
                  <span className="ic i-check" aria-hidden="true" style={{ color: "var(--pos)" }}></span>
                  Money lessons that pay small rewards
                </li>
                <li className="row" style={{ alignItems: "flex-start" }}>
                  <span className="ic i-check" aria-hidden="true" style={{ color: "var(--pos)" }}></span>
                  Shared goals the whole family saves toward
                </li>
                <li className="row" style={{ alignItems: "flex-start" }}>
                  <span className="ic i-check" aria-hidden="true" style={{ color: "var(--pos)" }}></span>
                  Invite a co-guardian — also a verified adult
                </li>
              </ul>
            </div>
          </div>
        </section>
        <section id="merchants" style={{ background: "var(--surface)", borderBlock: "1px solid var(--border)" }}>
          <div style={{ maxWidth: "1240px", margin: "0 auto", padding: "72px clamp(16px, 4vw, 56px)" }} className="split">
            <div className="col" style={{ gap: "16px" }}>
              <span className="t-label">
                For merchants
              </span>
              <h2 className="t-h2">
                One check before you take payment.
              </h2>
              <p className="t-lead">
                Read the badge, get a yes or a no with a reason. Works with Concordium today and on Ethereum with the same identity and rules.
              </p>
              <div className="row wrap">
                <Link className="btn btn-primary" href="/merchants">
                  Add the check
                </Link>
                <Link className="btn btn-secondary" href="/check">
                  <span className="ic i-qr" aria-hidden="true"></span>
                  Try a badge
                </Link>
              </div>
            </div>
            <pre className="t-mono" style={{ margin: "0", background: "#1C1A2B", color: "#E8E5F5", padding: "24px", borderRadius: "var(--r-lg)", fontSize: "13px", lineHeight: "1.7", overflowX: "auto" }}>
              {"const result = await jellybean.check({ badge: \"JyP9Vd7z2nNJMgAatVwM3\", amount: { value: \"1.50\", asset: \"CCD\" }, minAge: 13, }); if (!result.ok) refuse(result.reason); // → \"age_limit\" · recorded on chain"}
            </pre>
          </div>
        </section>
        <section style={{ maxWidth: "1240px", margin: "0 auto", padding: "88px clamp(16px, 4vw, 56px)", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: "20px" }}>
          <h2 className="t-h1" style={{ maxWidth: "760px" }}>
            Give them room to learn. Keep your hand on the rules.
          </h2>
          <Link className="btn btn-primary" href="/parent/onboarding">
            {"Set up your family "}
            <span className="ic i-arrow" aria-hidden="true"></span>
          </Link>
          <span className="testnet">
            Running on testnet
          </span>
        </section>
        <footer style={{ borderTop: "1px solid var(--border)", padding: "28px clamp(16px, 4vw, 56px)", display: "flex", gap: "20px", flexWrap: "wrap", justifyContent: "space-between" }} className="t-sm t-3">
          <span>
            © JellyBean
          </span>
          <div className="row wrap" style={{ gap: "20px" }}>
            <a href="#" style={{ color: "var(--text-2)" }}>
              Privacy
            </a>
            <a href="#" style={{ color: "var(--text-2)" }}>
              For merchants
            </a>
            <Link href="/check" style={{ color: "var(--text-2)" }}>
              Badge check
            </Link>
          </div>
        </footer>
      </div>
    </>
  );
}
