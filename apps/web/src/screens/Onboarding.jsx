'use client';
// GENERATED from design/Onboarding.dc.html. Remove this line once you edit the file by hand, so a re-import leaves it alone.
import Link from 'next/link';
import { DCLogic, useDC } from '@/lib/dc';

class Logic extends DCLogic {
  renderVals() { return { theme: this.props.theme ?? 'light' }; }
}

export default function Onboarding(props) {
  const v = useDC(Logic, props);
  return (
    <>
      <div className="jb" data-theme={v.theme} style={{ width: "100%" }}>
        <header style={{ display: "flex", alignItems: "center", gap: "16px", padding: "16px clamp(16px, 4vw, 40px)", borderBottom: "1px solid var(--border)", background: "var(--surface)", flexWrap: "wrap" }}>
          <Link className="logo" href="/">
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
          <ol className="hsteps hide-phone" style={{ marginLeft: "auto" }}>
            <li className="done">
              <span className="n">
                <span className="ic i-check sm" aria-hidden="true"></span>
              </span>
              Connect wallet
            </li>
            <li className="sep" aria-hidden="true"></li>
            <li className="on">
              <span className="n">
                2
              </span>
              Prove 18+
            </li>
            <li className="sep" aria-hidden="true"></li>
            <li>
              <span className="n">
                3
              </span>
              Add your family
            </li>
          </ol>
          <span className="testnet show-narrow" style={{ marginLeft: "auto" }}>
            Testnet
          </span>
        </header>
        <main style={{ maxWidth: "1240px", margin: "0 auto", padding: "clamp(24px, 4vw, 48px) clamp(16px, 4vw, 40px)", display: "flex", flexDirection: "column", gap: "28px" }}>
          <div className="col" style={{ gap: "8px", maxWidth: "700px" }}>
            <span className="t-label">
              Step 2 of 3
            </span>
            <h1 className="t-h2">
              Prove you’re over 18 — without sharing your birthdate
            </h1>
            <p className="t-2">
              Your Concordium wallet makes a zero-knowledge proof from the ID you already verified there. We only learn “over 18: yes”. It’s done once and linked to your wallet.
            </p>
          </div>
          <div className="g3" style={{ alignItems: "stretch" }}>
            <section className="card col" style={{ gap: "14px" }}>
              <span className="t-label">
                A · Connect
              </span>
              <h2 className="t-h4">
                Connect your wallet
              </h2>
              <button className="btn btn-secondary btn-block" style={{ justifyContent: "flex-start" }}>
                <span className="chain chain-ccd" style={{ border: "0", background: "transparent", padding: "0" }}>
                  <span className="glyph" aria-hidden="true"></span>
                </span>
                Concordium Browser Wallet
                <span className="ic i-chevron" aria-hidden="true" style={{ marginLeft: "auto" }}></span>
              </button>
              <button className="btn btn-secondary btn-block" style={{ justifyContent: "flex-start" }}>
                <span className="ic i-qr" aria-hidden="true"></span>
                Concordium mobile (scan)
                <span className="ic i-chevron" aria-hidden="true" style={{ marginLeft: "auto" }}></span>
              </button>
              <div className="banner warn">
                <span className="ic i-wallet" aria-hidden="true"></span>
                <div>
                  <strong>
                    Wallet disconnected.
                  </strong>
                  {" Reconnect to keep going — your progress is saved."}
                </div>
              </div>
              <a className="t-sm" href="#">
                I don’t have a Concordium wallet yet
              </a>
            </section>
            <section className="card col" style={{ gap: "14px" }}>
              <span className="t-label">
                B · Request
              </span>
              <h2 className="t-h4">
                We’ll ask your wallet one question
              </h2>
              <div className="well col" style={{ gap: "10px" }}>
                <div className="row">
                  <span className="ic i-check" aria-hidden="true" style={{ color: "var(--pos)" }}></span>
                  <span className="t-sm">
                    <strong>
                      Shared:
                    </strong>
                    {" you are over 18"}
                  </span>
                </div>
                <div className="row">
                  <span className="ic i-x" aria-hidden="true" style={{ color: "var(--text-3)" }}></span>
                  <span className="t-sm">
                    <strong>
                      Not shared:
                    </strong>
                    {" birthdate, name, ID number, country"}
                  </span>
                </div>
              </div>
              <div className="row between t-sm">
                <span className="t-2">
                  Connected
                </span>
                <span className="hash">
                  {"4Gm2…x8Rt "}
                  <span className="ic i-copy" aria-hidden="true"></span>
                </span>
              </div>
              <button className="btn btn-primary btn-block" style={{ marginTop: "auto" }}>
                <span className="ic i-shield" aria-hidden="true"></span>
                Request proof
              </button>
            </section>
            <section className="card col" style={{ gap: "14px" }}>
              <span className="t-label">
                C · Waiting
              </span>
              <h2 className="t-h4">
                Approve in your wallet
              </h2>
              <div className="well row" style={{ gap: "14px" }}>
                <span className="sk" style={{ width: "40px", height: "40px", borderRadius: "50%" }}></span>
                <div className="col" style={{ gap: "2px" }}>
                  <strong className="t-sm">
                    Waiting for approval…
                  </strong>
                  <span className="t-xs t-3">
                    Open your Concordium wallet. The request is called “JellyBean — age over 18”.
                  </span>
                </div>
              </div>
              <ol className="steps">
                <li className="done">
                  <span className="dot">
                    <span className="ic i-check sm" aria-hidden="true"></span>
                  </span>
                  <div className="t">
                    Request sent
                  </div>
                </li>
                <li className="current">
                  <span className="dot">
                    2
                  </span>
                  <div>
                    <div className="t">
                      You approve in wallet
                    </div>
                    <div className="s">
                      No time limit
                    </div>
                  </div>
                </li>
                <li>
                  <span className="dot">
                    3
                  </span>
                  <div className="t">
                    Proof recorded on chain
                  </div>
                </li>
              </ol>
              <button className="btn btn-ghost btn-block" style={{ marginTop: "auto" }}>
                Cancel request
              </button>
            </section>
            <section className="card col" style={{ gap: "14px" }}>
              <span className="t-label">
                D · Declined
              </span>
              <span className="pill pill-unverified" style={{ alignSelf: "flex-start" }}>
                <span className="ic i-x" aria-hidden="true"></span>
                Declined in wallet
              </span>
              <h2 className="t-h4">
                No proof was shared
              </h2>
              <p className="t-sm t-2">
                You said no in your wallet, so nothing left it. You can try again whenever you’re ready. Without a proof, agents can’t be created.
              </p>
              <div className="row wrap" style={{ marginTop: "auto" }}>
                <button className="btn btn-primary">
                  Try again
                </button>
                <button className="btn btn-ghost">
                  Why we ask
                </button>
              </div>
            </section>
            <section className="card col" style={{ gap: "14px" }}>
              <span className="t-label">
                E · Failed
              </span>
              <span className="pill pill-failed" style={{ alignSelf: "flex-start" }}>
                <span className="ic i-alert" aria-hidden="true"></span>
                Couldn’t verify
              </span>
              <h2 className="t-h4">
                The proof didn’t check out
              </h2>
              <p className="t-sm t-2">
                Your wallet’s identity doesn’t include an age we can prove, or it has expired. Renew the identity in your wallet, then try again.
              </p>
              <div className="hash" style={{ alignSelf: "flex-start" }}>
                error: IDENTITY_EXPIRED
              </div>
              <div className="row wrap" style={{ marginTop: "auto" }}>
                <button className="btn btn-primary">
                  Try again
                </button>
                <a className="btn btn-ghost" href="#">
                  Get help
                </a>
              </div>
            </section>
            <section className="card col" style={{ gap: "14px", background: "var(--pos-soft)", borderColor: "transparent" }}>
              <span className="t-label">
                F · Verified
              </span>
              <span className="avatar lg" style={{ "--av-bg": "var(--surface)", color: "var(--pos)" }}>
                <span className="ic i-shield xl" aria-hidden="true"></span>
              </span>
              <h2 className="t-h3">
                You’re a verified adult
              </h2>
              <p className="t-sm t-2">
                Shops will see “verified adult: yes” on every agent you create. Nothing else.
              </p>
              <div className="row wrap" style={{ gap: "10px" }}>
                <span className="pill pill-verified">
                  <span className="ic i-shield" aria-hidden="true"></span>
                  Verified adult
                </span>
                <a className="xlink" href="#">
                  {"proof 3kBx…Qm7P "}
                  <span className="ic i-external" aria-hidden="true"></span>
                </a>
              </div>
              <Link className="btn btn-primary btn-block" href="/parent/agents/new" style={{ marginTop: "auto" }}>
                {"Add your first child "}
                <span className="ic i-arrow" aria-hidden="true"></span>
              </Link>
            </section>
          </div>
          <section className="card col" style={{ gap: "16px", alignItems: "center", textAlign: "center", padding: "48px 24px" }}>
            <span className="avatar xl av-grape">
              <svg viewBox="0 -4 64 68" aria-hidden="true">
                <path d="M33 9q2-7 7-8" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round"></path>
                <circle cx="41" cy="1" r="3" fill="currentColor"></circle>
                <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                <circle cx="26" cy="32" r="3.2" fill="#1C1A2B"></circle>
                <circle cx="40" cy="32" r="3.2" fill="#1C1A2B"></circle>
                <path d="M28 41q5 4 10 0" stroke="#1C1A2B" strokeWidth="2.6" fill="none" strokeLinecap="round"></path>
              </svg>
            </span>
            <h2 className="t-h3">
              Empty state · no children yet
            </h2>
            <p className="t-2" style={{ maxWidth: "460px" }}>
              Once you’re verified, add a child to give them their own agent. You choose the rules; you can change or pause them any time.
            </p>
            <Link className="btn btn-primary" href="/parent/agents/new">
              <span className="ic i-plus" aria-hidden="true"></span>
              Add a child
            </Link>
          </section>
        </main>
      </div>
    </>
  );
}
