'use client';
// GENERATED from design/States.dc.html. Remove this line once you edit the file by hand, so a re-import leaves it alone.
import Link from 'next/link';
import { DCLogic, useDC } from '@/lib/dc';

class Logic extends DCLogic {
  renderVals() { return { theme: this.props.theme ?? 'light' }; }
}

export default function States(props) {
  const v = useDC(Logic, props);
  return (
    <>
      <div className="jb" data-theme={v.theme} style={{ width: "1440px", minHeight: "2400px", padding: "64px 72px", display: "flex", flexDirection: "column", gap: "40px" }}>
        <header className="col" style={{ gap: "8px" }}>
          <span className="t-label">
            Used on every screen
          </span>
          <h1 className="t-h1">
            States
          </h1>
          <p className="t-2" style={{ maxWidth: "720px" }}>
            Signing, chain progress, empty, agent and account states, loading and errors. Each state names what happened, what it means for money, and one next step.
          </p>
        </header>
        <section className="col" style={{ gap: "16px" }}>
          <h2 className="t-h3">
            {"Wallet signature & transactions"}
          </h2>
          <div style={{ display: "grid", gridTemplateColumns: "1.15fr 1fr 1fr 1fr", gap: "20px", alignItems: "start" }}>
            <div className="dialog-scrim" style={{ borderRadius: "var(--r-xl)", padding: "28px" }}>
              <div className="dialog" role="dialog" aria-label="Waiting for wallet signature">
                <div className="col" style={{ gap: "14px" }}>
                  <div className="row between">
                    <span className="avatar" style={{ "--av-bg": "var(--brand-soft)", color: "var(--brand)" }}>
                      <span className="ic i-wallet lg" aria-hidden="true"></span>
                    </span>
                    <button className="btn btn-ghost btn-icon btn-sm" aria-label="Close">
                      <span className="ic i-x" aria-hidden="true"></span>
                    </button>
                  </div>
                  <h3 className="t-h4">
                    Approve in your wallet
                  </h3>
                  <dl className="sig-preview" style={{ margin: "0" }}>
                    <dt>
                      Action
                    </dt>
                    <dd>
                      Pause agent
                    </dd>
                    <dt>
                      Agent
                    </dt>
                    <dd>
                      Pip · #1641
                    </dd>
                    <dt>
                      Fee
                    </dt>
                    <dd>
                      ≈ 0.002 CCD
                    </dd>
                  </dl>
                  <div className="row" style={{ gap: "8px" }}>
                    <span className="sk" style={{ width: "16px", height: "16px", borderRadius: "50%" }}></span>
                    <span className="t-sm t-2">
                      Waiting for your signature…
                    </span>
                  </div>
                  <button className="btn btn-secondary btn-block">
                    Cancel
                  </button>
                </div>
              </div>
            </div>
            <div className="card col" style={{ gap: "12px" }}>
              <span className="pill pill-pending" style={{ alignSelf: "flex-start" }}>
                <span className="ic i-clock" aria-hidden="true"></span>
                Pending
              </span>
              <strong>
                Sent to Concordium
              </strong>
              <p className="t-sm t-2">
                Usually confirms in under 10 seconds. You can leave this page.
              </p>
              <div className="progress brand" style={{ height: "6px" }}>
                <span style={{ width: "60%" }}></span>
              </div>
              <a className="xlink" href="#">
                {"tx 8f3a…c21e "}
                <span className="ic i-external" aria-hidden="true"></span>
              </a>
            </div>
            <div className="card col" style={{ gap: "12px" }}>
              <span className="pill pill-active" style={{ alignSelf: "flex-start" }}>
                <span className="ic i-check" aria-hidden="true"></span>
                Confirmed
              </span>
              <strong>
                Pip is paused
              </strong>
              <p className="t-sm t-2">
                Shops will refuse from now on. Block 12,984,201.
              </p>
              <a className="xlink" href="#">
                {"tx 8f3a…c21e "}
                <span className="ic i-external" aria-hidden="true"></span>
              </a>
            </div>
            <div className="card col" style={{ gap: "12px" }}>
              <span className="pill pill-failed" style={{ alignSelf: "flex-start" }}>
                <span className="ic i-alert" aria-hidden="true"></span>
                Failed
              </span>
              <strong>
                Not confirmed
              </strong>
              <p className="t-sm t-2">
                Your wallet couldn’t pay the fee. Nothing changed — Pip is still active.
              </p>
              <div className="row" style={{ gap: "8px" }}>
                <button className="btn btn-primary btn-sm">
                  Try again
                </button>
                <button className="btn btn-ghost btn-sm">
                  Details
                </button>
              </div>
            </div>
          </div>
        </section>
        <section className="col" style={{ gap: "16px" }}>
          <h2 className="t-h3">
            {"Agent & account"}
          </h2>
          <div className="g2">
            <div className="col" style={{ gap: "12px" }}>
              <div className="banner warn">
                <span className="ic i-pause" aria-hidden="true"></span>
                <div className="grow">
                  <strong>
                    Agent paused.
                  </strong>
                  {" Shops refuse with “paused”. Allowance is held."}
                </div>
                <button className="btn btn-secondary btn-sm">
                  Resume
                </button>
              </div>
              <div className="banner neg">
                <span className="ic i-x" aria-hidden="true"></span>
                <div className="grow">
                  <strong>
                    Agent revoked on 2 Dec.
                  </strong>
                  {" It can never pay again. Balance returned to the treasury."}
                </div>
                <a className="xlink" href="#">
                  {"c7f0…2a19 "}
                  <span className="ic i-external" aria-hidden="true"></span>
                </a>
              </div>
              <div className="banner info">
                <span className="ic i-shield" aria-hidden="true"></span>
                <div className="grow">
                  <strong>
                    You’re not verified yet.
                  </strong>
                  {" Prove you’re over 18 to create agents."}
                </div>
                <Link className="btn btn-primary btn-sm" href="/parent/onboarding">
                  Verify
                </Link>
              </div>
              <div className="banner warn">
                <span className="ic i-wallet" aria-hidden="true"></span>
                <div className="grow">
                  <strong>
                    Wallet disconnected.
                  </strong>
                  {" You can look around, but changes need your wallet."}
                </div>
                <button className="btn btn-secondary btn-sm">
                  Reconnect
                </button>
              </div>
            </div>
            <div className="g2">
              <div className="card col" style={{ gap: "10px", opacity: "1" }}>
                <div className="row between">
                  <span className="row">
                    <span className="avatar av-sky">
                      <svg viewBox="0 0 64 64" aria-hidden="true">
                        <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                      </svg>
                    </span>
                    <strong>
                      Leo
                    </strong>
                  </span>
                  <span className="pill pill-paused">
                    <span className="ic i-pause" aria-hidden="true"></span>
                    Paused
                  </span>
                </div>
                <span className="amt lg">
                  7.20
                  <span className="cur">
                    CCD
                  </span>
                </span>
              </div>
              <div className="card col" style={{ gap: "10px", background: "var(--surface-2)" }}>
                <div className="row between">
                  <span className="row">
                    <span className="avatar" style={{ "--av-bg": "var(--surface-3)", color: "var(--text-3)" }}>
                      <svg viewBox="0 0 64 64" aria-hidden="true">
                        <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                      </svg>
                    </span>
                    <strong className="t-2">
                      Old agent
                    </strong>
                  </span>
                  <span className="pill pill-revoked">
                    <span className="ic i-x" aria-hidden="true"></span>
                    Revoked
                  </span>
                </div>
                <span className="amt lg void">
                  0.00
                  <span className="cur">
                    CCD
                  </span>
                </span>
              </div>
              <div className="card col" style={{ gap: "10px" }}>
                <div className="row between">
                  <strong>
                    Robin
                  </strong>
                  <span className="pill pill-unverified">
                    <span className="ic i-alert" aria-hidden="true"></span>
                    Unverified
                  </span>
                </div>
                <span className="t-sm t-3">
                  Proof expired · re-verify
                </span>
              </div>
              <div className="card col" style={{ gap: "10px" }}>
                <div className="row between">
                  <strong>
                    Wallet
                  </strong>
                  <span className="pill pill-unverified">
                    <span className="ic i-wallet" aria-hidden="true"></span>
                    Disconnected
                  </span>
                </div>
                <span className="t-sm t-3">
                  Last seen 4Gm2…x8Rt
                </span>
              </div>
            </div>
          </div>
        </section>
        <section className="col" style={{ gap: "16px" }}>
          <h2 className="t-h3">
            Empty states
          </h2>
          <div className="g4">
            <div className="card col" style={{ alignItems: "center", textAlign: "center", gap: "8px", padding: "28px 18px" }}>
              <span className="ic i-users xl" aria-hidden="true" style={{ color: "var(--text-3)" }}></span>
              <strong>
                No children yet
              </strong>
              <p className="t-sm t-2">
                Add a child to give them an agent.
              </p>
              <button className="btn btn-primary btn-sm">
                Add a child
              </button>
            </div>
            <div className="card col" style={{ alignItems: "center", textAlign: "center", gap: "8px", padding: "28px 18px" }}>
              <span className="ic i-clock xl" aria-hidden="true" style={{ color: "var(--text-3)" }}></span>
              <strong>
                No activity yet
              </strong>
              <p className="t-sm t-2">
                Payments and refusals will show here.
              </p>
            </div>
            <div className="card col" style={{ alignItems: "center", textAlign: "center", gap: "8px", padding: "28px 18px" }}>
              <span className="ic i-store xl" aria-hidden="true" style={{ color: "var(--text-3)" }}></span>
              <strong>
                Empty shop
              </strong>
              <p className="t-sm t-2">
                Add a treat or a book.
              </p>
              <button className="btn btn-secondary btn-sm">
                Add item
              </button>
            </div>
            <div className="card col" style={{ alignItems: "center", textAlign: "center", gap: "8px", padding: "28px 18px" }}>
              <span className="ic i-target xl" aria-hidden="true" style={{ color: "var(--text-3)" }}></span>
              <strong>
                No goals
              </strong>
              <p className="t-sm t-2">
                Save for something together.
              </p>
              <button className="btn btn-secondary btn-sm">
                New goal
              </button>
            </div>
          </div>
        </section>
        <section className="g2">
          <div className="col" style={{ gap: "16px" }}>
            <h2 className="t-h3">
              Loading
            </h2>
            <div className="card col" style={{ gap: "16px" }} aria-busy="true" aria-label="Loading family">
              <div className="row">
                <span className="sk" style={{ width: "64px", height: "64px", borderRadius: "50%" }}></span>
                <div className="col grow" style={{ gap: "8px" }}>
                  <span className="sk" style={{ height: "14px", width: "40%" }}></span>
                  <span className="sk" style={{ height: "10px", width: "25%" }}></span>
                </div>
                <span className="sk" style={{ width: "72px", height: "26px", borderRadius: "999px" }}></span>
              </div>
              <span className="sk" style={{ height: "36px", width: "50%" }}></span>
              <div className="row">
                <span className="sk" style={{ width: "40px", height: "40px", borderRadius: "12px" }}></span>
                <div className="col grow" style={{ gap: "8px" }}>
                  <span className="sk" style={{ height: "12px", width: "60%" }}></span>
                  <span className="sk" style={{ height: "10px", width: "35%" }}></span>
                </div>
                <span className="sk" style={{ width: "60px", height: "14px" }}></span>
              </div>
              <div className="row">
                <span className="sk" style={{ width: "40px", height: "40px", borderRadius: "12px" }}></span>
                <div className="col grow" style={{ gap: "8px" }}>
                  <span className="sk" style={{ height: "12px", width: "50%" }}></span>
                  <span className="sk" style={{ height: "10px", width: "30%" }}></span>
                </div>
                <span className="sk" style={{ width: "60px", height: "14px" }}></span>
              </div>
            </div>
          </div>
          <div className="col" style={{ gap: "16px" }}>
            <h2 className="t-h3">
              {"Errors & testnet"}
            </h2>
            <div className="banner neg">
              <span className="ic i-alert" aria-hidden="true"></span>
              <div className="grow">
                <strong>
                  Can’t reach the network.
                </strong>
                {" Showing balances from 16:40. Nothing you do now will be lost."}
              </div>
              <button className="btn btn-secondary btn-sm">
                Retry
              </button>
            </div>
            <div className="card col" style={{ alignItems: "center", textAlign: "center", gap: "10px", padding: "32px" }}>
              <span className="ic i-alert xl" aria-hidden="true" style={{ color: "var(--neg)" }}></span>
              <strong>
                We couldn’t load the timeline
              </strong>
              <p className="t-sm t-2">
                The block explorer isn’t answering. Your money is safe; this is only the view.
              </p>
              <button className="btn btn-primary btn-sm">
                Try again
              </button>
            </div>
            <div className="card row wrap" style={{ gap: "16px" }}>
              <span className="amt lg">
                38.00
                <span className="cur">
                  CCD
                </span>
              </span>
              <span className="testnet">
                Testnet
              </span>
              <p className="t-xs t-3 grow">
                The Testnet tag sits next to every amount and in every header while JellyBean runs on test networks. It is removed by one flag.
              </p>
            </div>
          </div>
        </section>
        <section className="jb child" data-theme={v.theme} style={{ borderRadius: "32px", padding: "32px", display: "flex", flexDirection: "column", gap: "16px" }}>
          <h2 className="t-h3">
            Child versions
          </h2>
          <div className="g3">
            <div className="card col" style={{ gap: "10px", borderWidth: "2px" }}>
              <span className="ic i-pause lg" aria-hidden="true" style={{ color: "var(--warn)" }}></span>
              <strong>
                Bean is resting
              </strong>
              <p className="t-sm t-2">
                Robin paused Bean for now. You can still do lessons!
              </p>
            </div>
            <div className="card col" style={{ gap: "10px", borderWidth: "2px" }}>
              <span className="ic i-wallet lg" aria-hidden="true" style={{ color: "var(--text-3)" }}></span>
              <strong>
                Can’t reach the bank right now
              </strong>
              <p className="t-sm t-2">
                Your beans are safe. Try again in a bit.
              </p>
              <button className="btn btn-secondary btn-sm" style={{ alignSelf: "flex-start" }}>
                Try again
              </button>
            </div>
            <div className="card col" style={{ gap: "10px", borderWidth: "2px" }}>
              <span className="sk" style={{ height: "18px", width: "60%" }}></span>
              <span className="sk" style={{ height: "120px", borderRadius: "24px" }}></span>
              <span className="t-sm t-3">
                Loading your jar…
              </span>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
