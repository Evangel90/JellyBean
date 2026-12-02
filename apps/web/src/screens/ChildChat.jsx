'use client';
// GENERATED from design/ChildChat.dc.html. Remove this line once you edit the file by hand, so a re-import leaves it alone.
import Link from 'next/link';
import { DCLogic, useDC } from '@/lib/dc';

class Logic extends DCLogic {
  renderVals() { return { theme: this.props.theme ?? 'light' }; }
}

export default function ChildChat(props) {
  const v = useDC(Logic, props);
  return (
    <>
      <div className="jb child" data-theme={v.theme} style={{ width: "100%", display: "flex", flexDirection: "column" }}>
        <header style={{ display: "flex", alignItems: "center", gap: "12px", padding: "14px clamp(16px, 3vw, 32px)", background: "var(--surface)", borderBottom: "2px solid var(--border)", position: "sticky", top: "0", zIndex: "2" }}>
          <Link className="btn btn-ghost btn-icon" href="/kid" aria-label="Back home">
            <span className="ic i-chevron lg" aria-hidden="true" style={{ transform: "rotate(180deg)" }}></span>
          </Link>
          <span className="avatar av-grape">
            <svg viewBox="0 -4 64 68" aria-hidden="true">
              <path d="M33 9q2-7 7-8" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round"></path>
              <circle cx="41" cy="1" r="3" fill="currentColor"></circle>
              <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
              <circle cx="26" cy="32" r="3.2" fill="#1C1A2B"></circle>
              <circle cx="40" cy="32" r="3.2" fill="#1C1A2B"></circle>
              <path d="M28 41q5 4 10 0" stroke="#1C1A2B" strokeWidth="2.6" fill="none" strokeLinecap="round"></path>
            </svg>
          </span>
          <div className="grow">
            <strong>
              Bean
            </strong>
            <div className="t-sm t-3">
              Your money helper
            </div>
          </div>
          <span className="amt" style={{ fontSize: "18px" }}>
            4.50
            <span className="cur">
              CCD
            </span>
          </span>
          <span className="testnet">
            Testnet
          </span>
        </header>
        <main style={{ flex: "1", width: "100%", maxWidth: "780px", margin: "0 auto", padding: "24px clamp(12px, 3vw, 24px)", display: "flex", flexDirection: "column", gap: "14px" }} aria-live="polite">
          <div className="bubble agent">
            Hi Maya! Do you want to learn something or shop today?
          </div>
          <div className="lesson" style={{ alignSelf: "flex-start", maxWidth: "460px", width: "100%" }}>
            <span className="art" style={{ background: "var(--brand-soft)", color: "var(--brand-ink)" }}>
              <span className="ic i-target lg" aria-hidden="true"></span>
            </span>
            <div className="grow">
              <span className="t-sm t-3">
                Lesson
              </span>
              <div>
                <strong>
                  Saving for later
                </strong>
              </div>
              <div className="t-sm t-3">
                5 steps · earn 0.50
              </div>
            </div>
            <Link className="btn btn-primary btn-sm" href="/kid/lesson">
              Start
            </Link>
          </div>
          <div className="bubble me">
            Can I buy the story book?
          </div>
          <div className="bubble agent">
            Sure! Here it is. It fits your rules.
          </div>
          <div className="card" style={{ alignSelf: "flex-start", maxWidth: "460px", width: "100%", borderWidth: "2px", borderRadius: "var(--r-lg)", display: "flex", gap: "16px", alignItems: "center" }}>
            <span style={{ width: "84px", height: "84px", borderRadius: "18px", background: "#E9E3FF", display: "grid", placeItems: "center", flex: "none" }}>
              <span className="ic i-book xl" aria-hidden="true" style={{ color: "#5236C8", width: "40px", height: "40px" }}></span>
            </span>
            <div className="col grow" style={{ gap: "6px" }}>
              <strong>
                Story book
              </strong>
              <span className="row" style={{ gap: "8px" }}>
                <span className="amt">
                  1.00
                  <span className="cur">
                    CCD
                  </span>
                </span>
                <span className="age">
                  6+
                </span>
              </span>
              <span className="t-sm t-2">
                After: 3.50 left in your jar
              </span>
            </div>
          </div>
          <div className="row wrap" style={{ gap: "10px", alignSelf: "flex-start" }}>
            <button className="btn btn-primary">
              Yes, buy it
            </button>
            <button className="btn btn-secondary">
              Not now
            </button>
          </div>
          <div className="bubble me">
            Yes, buy it
          </div>
          <div className="card col" style={{ alignSelf: "flex-start", maxWidth: "460px", width: "100%", gap: "10px", borderWidth: "2px", borderRadius: "var(--r-lg)" }}>
            <div className="row between">
              <span className="row" style={{ gap: "8px" }}>
                <span className="ic i-check" aria-hidden="true" style={{ color: "var(--pos)" }}></span>
                <strong>
                  Receipt
                </strong>
              </span>
              <span className="t-sm t-3">
                16:47
              </span>
            </div>
            <div className="row between">
              <span>
                Story book
              </span>
              <span className="amt">
                −1.00
                <span className="cur">
                  CCD
                </span>
              </span>
            </div>
            <div className="row between t-sm t-2">
              <span>
                From
              </span>
              <span>
                Family shop
              </span>
            </div>
            <div className="row between t-sm t-2">
              <span>
                Jar now
              </span>
              <span>
                3.50 CCD
              </span>
            </div>
            <span className="t-sm t-3">
              Ask Robin for your book.
            </span>
          </div>
          <div className="bubble me">
            Can I get the space game too?
          </div>
          <div className="refusal" style={{ alignSelf: "flex-start", maxWidth: "520px" }}>
            <span className="ri">
              <span className="ic i-info lg" aria-hidden="true"></span>
            </span>
            <div className="col" style={{ gap: "8px" }}>
              <h4 style={{ fontSize: "18px" }}>
                That one is for older kids
              </h4>
              <p style={{ fontSize: "16px" }}>
                The space game is for ages 13 and up. Your agent is for ages 8 to 12, so the shop said no. No beans were used.
              </p>
              <button className="btn btn-secondary btn-sm" style={{ alignSelf: "flex-start" }}>
                Show me games for me
              </button>
            </div>
          </div>
          <div className="bubble me">
            What about the game console?
          </div>
          <div className="refusal" style={{ alignSelf: "flex-start", maxWidth: "520px" }}>
            <span className="ri">
              <span className="ic i-info lg" aria-hidden="true"></span>
            </span>
            <div className="col" style={{ gap: "8px" }}>
              <h4 style={{ fontSize: "18px" }}>
                That one is too big for one go
              </h4>
              <p style={{ fontSize: "16px" }}>
                It costs 50. You can spend up to 2 at a time. Big things are great to save for!
              </p>
              <div className="row wrap" style={{ gap: "8px" }}>
                <button className="btn btn-primary btn-sm">
                  <span className="ic i-target sm" aria-hidden="true"></span>
                  Make it a goal
                </button>
                <button className="btn btn-secondary btn-sm">
                  {"Ask Robin "}
                  <span className="later" style={{ marginLeft: "6px" }}>
                    Later
                  </span>
                </button>
              </div>
            </div>
          </div>
          <div className="bubble agent">
            Quick question from your lesson!
          </div>
          <div className="card col" style={{ alignSelf: "flex-start", maxWidth: "520px", width: "100%", gap: "12px", borderWidth: "2px", borderRadius: "var(--r-lg)" }}>
            <span className="t-sm t-3">
              Quiz · 2 of 3
            </span>
            <strong style={{ fontSize: "20px" }}>
              Which one is a need?
            </strong>
            <div className="col" style={{ gap: "8px" }} role="radiogroup" aria-label="Answers">
              <button className="btn btn-secondary" style={{ justifyContent: "flex-start", borderRadius: "18px" }}>
                A toy car
              </button>
              <button className="btn" style={{ justifyContent: "space-between", borderRadius: "18px", background: "var(--pos-soft)", color: "var(--text)", border: "2px solid var(--pos)" }}>
                {"Water to drink "}
                <span className="row" style={{ gap: "6px", color: "var(--pos)" }}>
                  <span className="ic i-check" aria-hidden="true"></span>
                  Yes!
                </span>
              </button>
              <button className="btn btn-secondary" style={{ justifyContent: "flex-start", borderRadius: "18px" }}>
                Stickers
              </button>
            </div>
          </div>
          <div className="card row" style={{ alignSelf: "flex-start", maxWidth: "520px", width: "100%", gap: "16px", borderRadius: "var(--r-lg)", background: "var(--pos-soft)", borderColor: "transparent" }}>
            <span className="avatar lg" style={{ "--av-bg": "var(--surface)", color: "var(--pos)" }}>
              <span className="ic i-gift xl" aria-hidden="true"></span>
            </span>
            <div className="col grow" style={{ gap: "2px" }}>
              <strong style={{ fontSize: "20px" }}>
                You earned a reward!
              </strong>
              <span className="t-sm t-2">
                For finishing “Needs and wants”
              </span>
            </div>
            <span className="amt pos" style={{ fontSize: "26px", fontFamily: "var(--font-display)" }}>
              +0.50
              <span className="cur">
                CCD
              </span>
            </span>
          </div>
        </main>
        <footer style={{ position: "sticky", bottom: "0", background: "var(--surface)", borderTop: "2px solid var(--border)", padding: "12px clamp(12px, 3vw, 24px) 16px" }}>
          <div style={{ maxWidth: "780px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "10px" }}>
            <div className="row wrap" style={{ gap: "8px" }}>
              <button className="btn btn-secondary btn-sm">
                Teach me something
              </button>
              <button className="btn btn-secondary btn-sm">
                What can I buy?
              </button>
              <button className="btn btn-secondary btn-sm">
                How’s my goal?
              </button>
            </div>
            <form className="row" style={{ gap: "10px" }}>
              <label htmlFor="chat-in" style={{ position: "absolute", left: "-9999px" }}>
                Message Bean
              </label>
              <div className="input-group grow" style={{ borderRadius: "999px", borderWidth: "2px", minHeight: "56px" }}>
                <input id="chat-in" placeholder="Ask Bean…" style={{ fontFamily: "var(--font-read)", fontSize: "18px" }} />
              </div>
              <button className="btn btn-primary btn-icon" aria-label="Send" style={{ width: "56px", padding: "0" }}>
                <span className="ic i-arrow lg" aria-hidden="true"></span>
              </button>
            </form>
          </div>
        </footer>
      </div>
    </>
  );
}
