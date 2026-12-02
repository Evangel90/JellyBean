'use client';
// GENERATED from design/Later.dc.html. Remove this line once you edit the file by hand, so a re-import leaves it alone.
import Link from 'next/link';
import { Fragment } from 'react';
import { DCLogic, useDC } from '@/lib/dc';

class Logic extends DCLogic {
  renderVals() {
    const N = [
      ['goal','i-chat','Maya asks to buy Puzzle box','3.00 CCD · over the limit · approve once?','now',true],
      ['no','i-x','Bean refused Game console','Over the limit · nothing charged','16:55',true],
      ['no','i-alert','Treasury running low','Covers 1 more week of allowance','Mon',false],
      ['in','i-target','Goal reached: Board game night','15.00 CCD saved · pay out when ready','12 Oct',false],
      ['in','i-shield','Sam accepted your invite','Waiting for Sam to prove 18+','30 Nov',false]
    ];
    const notes = N.map(([ico, icon, title, body, time, unread]) => ({ ico, icon, title, body, time, bg: unread ? 'var(--brand-soft)' : 'transparent' }));
    return { theme: this.props.theme ?? 'light', notes };
  }
}

export default function Later(props) {
  const v = useDC(Logic, props);
  return (
    <>
      <div className="jb" data-theme={v.theme} style={{ width: "1440px", minHeight: "1700px", padding: "64px 72px", display: "flex", flexDirection: "column", gap: "40px" }}>
        <header className="row between" style={{ alignItems: "flex-end" }}>
          <div className="col" style={{ gap: "8px" }}>
            <span className="later" style={{ alignSelf: "flex-start" }}>
              Later
            </span>
            <h1 className="t-h1">
              Suggested extras
            </h1>
          </div>
          <p className="t-2" style={{ maxWidth: "520px" }}>
            Designed now so the system already has room for them. Not in the first release.
          </p>
        </header>
        <section className="col" style={{ gap: "16px" }}>
          <div className="row" style={{ gap: "12px" }}>
            <h2 className="t-h3">
              Ask a parent
            </h2>
            <span className="later">
              Later
            </span>
          </div>
          <p className="t-2" style={{ maxWidth: "760px" }}>
            After an over-limit refusal the child can send one request. The parent approves it once from the notification; it never raises the limit.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "20px", alignItems: "start" }}>
            <div className="jb child" data-theme={v.theme} style={{ borderRadius: "32px", padding: "24px", display: "flex", flexDirection: "column", gap: "14px", border: "1px solid var(--border)" }}>
              <span className="t-sm t-3">
                1 · Maya, after a refusal
              </span>
              <div className="refusal">
                <span className="ri">
                  <span className="ic i-info lg" aria-hidden="true"></span>
                </span>
                <div className="col" style={{ gap: "8px" }}>
                  <h4 style={{ fontSize: "18px" }}>
                    Puzzle box is 3.00
                  </h4>
                  <p style={{ fontSize: "15px" }}>
                    You can spend up to 2 at a time. You can ask Robin to say yes just this once.
                  </p>
                  <button className="btn btn-primary btn-sm" style={{ alignSelf: "flex-start" }}>
                    Ask Robin
                  </button>
                </div>
              </div>
              <div className="card row" style={{ gap: "12px", borderWidth: "2px" }}>
                <span className="ic i-clock lg" aria-hidden="true" style={{ color: "var(--info)" }}></span>
                <div>
                  <strong>
                    Asked Robin
                  </strong>
                  <div className="t-sm t-2">
                    We’ll tell you when Robin answers.
                  </div>
                </div>
              </div>
            </div>
            <div className="col" style={{ gap: "14px" }}>
              <span className="t-sm t-3">
                2 · Robin’s phone notification
              </span>
              <div className="card col" style={{ gap: "12px", boxShadow: "var(--shadow-2)", borderRadius: "20px" }}>
                <div className="row between">
                  <span className="row t-xs t-3" style={{ gap: "6px" }}>
                    <span className="avatar sm av-grape" style={{ width: "20px", height: "20px" }}>
                      <svg viewBox="0 0 64 64" aria-hidden="true">
                        <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                      </svg>
                    </span>
                    JellyBean · now
                  </span>
                </div>
                <strong>
                  Maya asks to buy Puzzle box
                </strong>
                <span className="t-sm t-2">
                  {"3.00 CCD at Kite & Pebble · over Bean’s 2.00 limit"}
                </span>
                <div className="row" style={{ gap: "8px" }}>
                  <button className="btn btn-primary btn-sm" style={{ flex: "1" }}>
                    <span className="ic i-check sm" aria-hidden="true"></span>
                    Approve once
                  </button>
                  <button className="btn btn-secondary btn-sm" style={{ flex: "1" }}>
                    Decline
                  </button>
                </div>
              </div>
              <p className="t-xs t-3">
                Approve opens a wallet signature for this one purchase. The limit stays 2.00.
              </p>
            </div>
            <div className="col" style={{ gap: "14px" }}>
              <span className="t-sm t-3">
                3 · Result in the timeline
              </span>
              <div className="card" style={{ padding: "4px 18px" }}>
                <div className="tl-row">
                  <span className="tl-ico goal">
                    <span className="ic i-check" aria-hidden="true"></span>
                  </span>
                  <span className="tl-what">
                    Approved once · Puzzle box
                  </span>
                  <span className="tl-meta">
                    Robin · 17:02
                  </span>
                  <span className="tl-right">
                    <a className="xlink" href="#">
                      {"a51e…77c3 "}
                      <span className="ic i-external" aria-hidden="true"></span>
                    </a>
                  </span>
                </div>
                <div className="tl-row">
                  <span className="tl-ico out">
                    <span className="ic i-bag" aria-hidden="true"></span>
                  </span>
                  <span className="tl-what">
                    Bought · Puzzle box
                  </span>
                  <span className="tl-meta">
                    {"Maya · Kite & Pebble · 17:03"}
                  </span>
                  <span className="tl-right">
                    <span className="amt neg">
                      −3.00
                      <span className="cur">
                        CCD
                      </span>
                    </span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
        <div className="g2" style={{ alignItems: "start" }}>
          <section className="col" style={{ gap: "16px" }}>
            <div className="row" style={{ gap: "12px" }}>
              <h2 className="t-h3">
                Notification centre
              </h2>
              <span className="later">
                Later
              </span>
            </div>
            <div className="card" style={{ padding: "0", overflow: "hidden" }}>
              <div className="row between" style={{ padding: "14px 20px", borderBottom: "1px solid var(--border)" }}>
                <strong>
                  Notifications
                </strong>
                <button className="btn btn-ghost btn-sm">
                  Mark all read
                </button>
              </div>
              {(v.notes ?? []).map((n, i0) => (
                <Fragment key={i0}>
                  <div className="row" style={{ gap: "14px", padding: "14px 20px", borderBottom: "1px solid var(--border)", alignItems: "flex-start", background: n.bg }}>
                    <span className={`tl-ico ${n.ico}`} style={{ width: "36px", height: "36px", borderRadius: "10px", flex: "none" }}>
                      <span className={`ic ${n.icon}`} aria-hidden="true"></span>
                    </span>
                    <div className="grow col" style={{ gap: "2px" }}>
                      <span style={{ fontWeight: "600" }}>
                        {n.title}
                      </span>
                      <span className="t-sm t-2">
                        {n.body}
                      </span>
                    </div>
                    <span className="t-xs t-3" style={{ whiteSpace: "nowrap" }}>
                      {n.time}
                    </span>
                  </div>
                </Fragment>
              ))}
            </div>
          </section>
          <section className="col" style={{ gap: "16px" }}>
            <div className="row" style={{ gap: "12px" }}>
              <h2 className="t-h3">
                Weekly summary
              </h2>
              <span className="later">
                Later
              </span>
            </div>
            <div className="card pad-lg col" style={{ gap: "18px" }}>
              <div className="col" style={{ gap: "4px" }}>
                <span className="t-label">
                  Week of 30 Nov
                </span>
                <h3 className="t-h3">
                  A good week for saving
                </h3>
              </div>
              <div className="g4 keep2">
                <div className="well col" style={{ gap: "2px" }}>
                  <span className="t-xs t-3">
                    Earned
                  </span>
                  <span className="amt pos" style={{ fontSize: "20px" }}>
                    +12.50
                    <span className="cur">
                      CCD
                    </span>
                  </span>
                </div>
                <div className="well col" style={{ gap: "2px" }}>
                  <span className="t-xs t-3">
                    Spent
                  </span>
                  <span className="amt" style={{ fontSize: "20px" }}>
                    3.00
                    <span className="cur">
                      CCD
                    </span>
                  </span>
                </div>
                <div className="well col" style={{ gap: "2px" }}>
                  <span className="t-xs t-3">
                    Saved
                  </span>
                  <span className="amt" style={{ fontSize: "20px" }}>
                    2.00
                    <span className="cur">
                      CCD
                    </span>
                  </span>
                </div>
                <div className="well col" style={{ gap: "2px" }}>
                  <span className="t-xs t-3">
                    Lessons
                  </span>
                  <span className="amt" style={{ fontSize: "20px" }}>
                    3
                  </span>
                </div>
              </div>
              <div className="col" style={{ gap: "10px" }}>
                <div className="row between t-sm">
                  <span className="row">
                    <span className="avatar sm av-tangerine">
                      <svg viewBox="0 0 64 64" aria-hidden="true">
                        <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                      </svg>
                    </span>
                    Maya
                  </span>
                  <span className="t-2">
                    2 lessons · 1 purchase · 3 refusals
                  </span>
                </div>
                <div className="row between t-sm">
                  <span className="row">
                    <span className="avatar sm av-sky">
                      <svg viewBox="0 0 64 64" aria-hidden="true">
                        <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
                      </svg>
                    </span>
                    Leo
                  </span>
                  <span className="t-2">
                    1 lesson · 1 purchase · paused since Tue
                  </span>
                </div>
              </div>
              <div className="banner info">
                <span className="ic i-info" aria-hidden="true"></span>
                <div>
                  Maya tried two things outside her rules today. A good moment to talk about saving for the console.
                </div>
              </div>
              <Link className="btn btn-secondary btn-sm" href="/parent/timeline" style={{ alignSelf: "flex-start" }}>
                Open the timeline
              </Link>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
