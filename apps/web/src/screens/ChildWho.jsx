'use client';
// "Who's here?" The child taps their own bean and types their PIN; then this device shows only
// their pages. A parent or guardian leaves child mode from the bottom of this screen.
import { useEffect, useRef, useState } from 'react';
import { Bean } from '@/components/art/Bean';
import { Logo } from '@/components/Logo';
import { ThemeToggle } from '@/components/ThemeToggle';
import { kidHref } from '@/components/ChildShell';
import { shortHash } from '@/lib/live';
import { useTheme } from '@/lib/theme';
import { leaveChildMode, walletText } from '@/lib/wallet';

const CSS = `
.kw{min-height:100dvh;display:flex;flex-direction:column;align-items:center;gap:28px;padding:20px clamp(16px,4vw,40px) 40px}
.kw-top{width:100%;max-width:880px;display:flex;align-items:center;justify-content:space-between}
.kw-main{width:100%;max-width:640px;display:flex;flex-direction:column;align-items:center;gap:24px;text-align:center;flex:1}
.kw-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:16px;width:100%}
.kw-child{display:flex;flex-direction:column;align-items:center;gap:8px;padding:20px 12px;border:2px solid var(--border);border-radius:var(--r-xl);background:var(--surface);color:inherit;font:inherit;cursor:pointer;transition:transform var(--dur-1) var(--ease-out),border-color var(--dur-1) var(--ease-out)}
.kw-child:hover{border-color:var(--brand);transform:translateY(-2px)}
.kw-child:focus-visible{outline:3px solid var(--brand);outline-offset:3px}
.kw-child strong{font-family:var(--font-display);font-size:22px}
.kw-dots{display:flex;gap:14px;justify-content:center}
.kw-dots i{width:20px;height:20px;border-radius:50%;border:2.5px solid var(--border-strong);background:transparent}
.kw-dots i.on{background:var(--brand);border-color:var(--brand)}
.kw-dots.shake{animation:kw-shake .35s}
@keyframes kw-shake{25%{transform:translateX(-8px)}75%{transform:translateX(8px)}}
.kw-pad{display:grid;grid-template-columns:repeat(3,72px);gap:12px;justify-content:center}
.kw-pad button{height:72px;border-radius:50%;border:2px solid var(--border-strong);background:var(--surface);color:var(--text);font:800 26px var(--font-display);cursor:pointer}
.kw-pad button:hover{background:var(--surface-2)}
.kw-pad button:active{transform:scale(.95)}
.kw-pad button:focus-visible{outline:3px solid var(--brand);outline-offset:2px}
.kw-pad button:disabled{opacity:.4;cursor:default}
.kw-pad .ghost{border-color:transparent;background:transparent;font-size:16px;font-family:var(--font-ui);font-weight:650}
.kw-parent{width:100%;max-width:420px;border-top:1px solid var(--border);padding-top:20px;display:flex;flex-direction:column;gap:12px;align-items:center;text-align:center}
@media (prefers-reduced-motion:reduce){.kw-dots.shake{animation:none}.kw-child{transition:none}}
`;

const wait = (seconds) => (seconds > 90 ? `${Math.ceil(seconds / 60)} minutes` : `${seconds} seconds`);

/**
 * `unlock` is what a grown-up must do to leave child mode: 'wallet' (sign with the family's wallet, account `address`),
 * 'passcode' (the demo family's passcode) or 'open' (nothing: the demo on a computer with no passcode).
 * @param {{ next?: string | null, current?: string | null, wantsParent?: boolean, unlock?: 'wallet' | 'passcode' | 'open', address?: string | null }} props
 */
export default function ChildWho({ next = null, current = null, wantsParent = false, unlock = 'open', address = null }) {
  const theme = useTheme();
  const [children, setChildren] = useState(null); // null while loading, false when it failed
  const [picked, setPicked] = useState(null);
  const [pin, setPin] = useState('');
  const [note, setNote] = useState(null);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [parentNote, setParentNote] = useState(null);
  const [signing, setSigning] = useState(false);
  const sending = useRef(false);

  const load = () => {
    setChildren(null);
    fetch('/api/children')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('failed'))))
      .then((body) => setChildren(body.children ?? []))
      .catch(() => setChildren(false));
  };
  useEffect(load, []);

  const enter = async (child, code) => {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setNote(null);
    try {
      const res = await fetch('/kid/session', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tokenId: child.tokenId, pin: code }) });
      const body = await res.json().catch(() => null);
      if (res.ok && body?.ok) {
        // A full page load, so the server sees the new session at once.
        window.location.assign(next ?? kidHref('/kid', child.tokenId));
        return;
      }
      setPin('');
      setShake(true);
      setTimeout(() => setShake(false), 400);
      if (body?.error === 'locked') setNote(`Too many tries. Ask your parent or guardian, or wait ${wait(body.retryAfterSeconds ?? 600)}.`);
      else if (body?.error === 'wrong_pin') setNote(body.triesLeft > 0 ? `That is not the right PIN. You have ${body.triesLeft} ${body.triesLeft === 1 ? 'try' : 'tries'} left.` : 'That is not the right PIN. Ask your parent or guardian for help.');
      else setNote('I could not check just now. Please try again.');
    } catch {
      setPin('');
      setNote('I could not check just now. Please try again.');
    }
    sending.current = false;
    setBusy(false);
  };

  const choose = (child) => {
    setNote(null);
    setPin('');
    if (child.pinSet) setPicked(child);
    else {
      setPicked(child);
      enter(child, undefined);
    }
  };

  const press = (digit) => {
    if (busy || pin.length >= 4) return;
    const nextPin = pin + digit;
    setPin(nextPin);
    setNote(null);
    if (nextPin.length === 4) enter(picked, nextPin);
  };

  // A keyboard works too: digits, Backspace, and Escape to go back.
  useEffect(() => {
    if (!picked?.pinSet) return undefined;
    const onKey = (event) => {
      if (event.target instanceof HTMLInputElement) return;
      if (/^\d$/.test(event.key)) press(event.key);
      else if (event.key === 'Backspace') setPin((p) => p.slice(0, -1));
      else if (event.key === 'Escape') setPicked(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const leave = async (event) => {
    event?.preventDefault();
    setParentNote(null);
    try {
      const res = await fetch('/kid/session/leave', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ passcode }) });
      const body = await res.json().catch(() => null);
      if (res.ok && body?.ok) return void window.location.assign('/parent');
      setPasscode('');
      setParentNote(body?.error === 'locked' ? `Too many wrong tries. Wait ${wait(body.retryAfterSeconds ?? 600)}.` : body?.error === 'wrong_passcode' ? 'That is not the family passcode.' : 'That did not work. Try again.');
    } catch {
      setParentNote('The server could not be reached. Try again.');
    }
  };

  // A wallet family: the parent's wallet signs a fresh message for the same account, as at sign-in.
  const leaveWithWallet = async () => {
    if (signing) return;
    setSigning(true);
    setParentNote(null);
    try {
      await leaveChildMode(address);
      return void window.location.assign('/parent');
    } catch (err) {
      setParentNote(err?.name === 'WalletError' ? walletText(err) : err?.message ?? 'That did not work. Try again.');
    }
    setSigning(false);
  };

  return (
    <div className="jb child kid kw" data-theme={theme}>
      <style>{CSS}</style>
      <header className="kw-top"><Logo href="/kid/who" /><ThemeToggle /></header>

      <main className="kw-main" id="main">
        {picked?.pinSet ? (
          <>
            <Bean color={picked.profile.avatar} face size={110} />
            <h1 className="t-h2">Hi {picked.profile.child}! Type your PIN</h1>
            <div className={`kw-dots ${shake ? 'shake' : ''}`} role="status" aria-label={`${pin.length} of 4 numbers typed`}>
              {[0, 1, 2, 3].map((n) => <i key={n} className={n < pin.length ? 'on' : ''}></i>)}
            </div>
            <p className="t-2" role="alert" style={{ minHeight: 24, margin: 0, fontSize: 16 }}>{note ?? (busy ? 'Checking…' : '')}</p>
            <div className="kw-pad">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => <button key={digit} type="button" disabled={busy} onClick={() => press(digit)}>{digit}</button>)}
              <button type="button" className="ghost" onClick={() => { setPicked(null); setNote(null); }}>Back</button>
              <button type="button" disabled={busy} onClick={() => press('0')}>0</button>
              <button type="button" className="ghost" disabled={busy || !pin} onClick={() => setPin((p) => p.slice(0, -1))} aria-label="Delete the last number">Delete</button>
            </div>
          </>
        ) : (
          <>
            <h1 className="t-h1" style={{ fontSize: 'clamp(34px, 8vw, 52px)' }}>Who’s here?</h1>
            <p className="t-2" style={{ fontSize: 18, margin: 0 }}>Tap your bean to open your jar.</p>
            {children === null ? <div className="sk" style={{ width: '100%', height: 190, borderRadius: 'var(--r-xl)' }} role="status" aria-label="Getting your family"></div> : null}
            {children === false ? (
              <div className="banner warn" role="alert">
                <span className="ic i-alert" aria-hidden="true"></span>
                <div className="grow">I can’t find your family right now.</div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={load}>Try again</button>
              </div>
            ) : null}
            {children && !children.length ? <p className="t-2">No children have been added yet. A parent or guardian can add one from the parent pages.</p> : null}
            {children && children.length ? (
              <div className="kw-grid">
                {children.map((child) => (
                  <button key={child.tokenId} type="button" className="kw-child" disabled={busy} onClick={() => choose(child)} aria-label={`${child.profile.child}${child.pinSet ? ', needs a PIN' : ''}`}>
                    <Bean color={child.profile.avatar} face size={96} />
                    <strong>{child.profile.child}</strong>
                    <span className="t-sm t-3 row" style={{ gap: 6 }}>
                      {child.pinSet ? <><span className="ic i-lock sm" aria-hidden="true"></span>PIN</> : child.tokenId === current ? 'Here now' : 'No PIN'}
                    </span>
                  </button>
                ))}
              </div>
            ) : null}
            {note ? <p className="t-2" role="alert" style={{ margin: 0 }}>{note}</p> : null}
          </>
        )}
      </main>

      {picked?.pinSet ? null : (
        <section className="kw-parent" aria-label="For a parent or guardian">
          <strong className="t-sm">{wantsParent ? 'The parent pages are closed while a child is using this device.' : 'Parent or guardian?'}</strong>
          {!current ? (
            <a className="btn btn-secondary btn-sm" href="/parent">Go to the parent pages</a>
          ) : unlock === 'wallet' ? (
            <>
              <button type="button" className="btn btn-secondary btn-sm" onClick={leaveWithWallet} disabled={signing}>
                <span className="ic i-wallet sm" aria-hidden="true"></span>{signing ? 'Approve in your wallet…' : 'Open the parent pages with my wallet'}
              </button>
              <span className="t-xs t-3">Your wallet signs a short message for account <span className="t-mono">{shortHash(address)}</span>. It sends nothing and costs nothing.</span>
            </>
          ) : unlock === 'passcode' ? (
            <form className="row wrap" style={{ gap: 8, justifyContent: 'center' }} onSubmit={leave}>
              <label htmlFor="kw-pass" style={{ position: 'absolute', left: -9999 }}>Family passcode</label>
              <input id="kw-pass" className="input" type="password" autoComplete="current-password" placeholder="Family passcode" value={passcode} onChange={(e) => setPasscode(e.target.value)} style={{ maxWidth: 220 }} />
              <button type="submit" className="btn btn-secondary btn-sm" disabled={!passcode}>Open the parent pages</button>
            </form>
          ) : (
            <>
              <button type="button" className="btn btn-secondary btn-sm" onClick={leave}>Open the parent pages</button>
              <span className="t-xs t-3">No family passcode is set on this computer, so this step is not locked.</span>
            </>
          )}
          {parentNote ? <span className="t-sm" role="alert" style={{ color: 'var(--neg)' }}>{parentNote}</span> : null}
        </section>
      )}
    </div>
  );
}
