'use client';
// Family sign-in for a hosted demo: one shared passcode opens the parent and child pages.
// It is not an account per person. In the real product the parent signs in with their own wallet.
import Link from 'next/link';
import { useState } from 'react';
import { Bean } from '@/components/art/Bean';
import { Logo } from '@/components/Logo';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useTheme } from '@/lib/theme';

/** mode: 'ask' (passcode wanted) | 'off' (no passcode on this copy) | 'setup' (server not configured) */
export default function SignIn({ next = '/parent', mode = 'ask', initialError = '' }) {
  const theme = useTheme();
  const [passcode, setPasscode] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!passcode.trim()) return setError('Type the family passcode first.');
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/sign-in/attempt', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ passcode, next }) });
      const body = await res.json().catch(() => null);
      if (res.ok && body?.ok) {
        // A full page load, so every page starts with the new session.
        window.location.assign(body.next ?? next);
        return;
      }
      setError(body?.error ?? 'Sign-in did not work. Please try again.');
    } catch {
      setError('The sign-in request could not be sent. Check your connection and try again.');
    }
    setBusy(false);
  };

  return (
    <div className="jb" data-theme={theme} style={{ width: '100%', minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <nav style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '18px clamp(16px, 4vw, 56px)', borderBottom: '1px solid var(--border)' }}>
        <Logo href="/" />
        <span className="testnet" style={{ marginLeft: 'auto' }}>Testnet</span>
        <ThemeToggle />
      </nav>

      <main style={{ flex: 1, width: '100%', maxWidth: 480, margin: '0 auto', padding: 'clamp(28px, 7vw, 72px) clamp(16px, 4vw, 24px)', display: 'flex', flexDirection: 'column', gap: 24, boxSizing: 'border-box' }}>
        <div className="col" style={{ gap: 12, alignItems: 'flex-start' }}>
          <Bean color="grape" face mood={error ? 'oh' : 'happy'} size={76} rotate={-8} />
          <h1 className="t-h1">Family sign-in</h1>
          <p className="t-lead">
            {mode === 'off'
              ? 'This copy of JellyBean has no passcode, so there is nothing to sign in to.'
              : 'Enter the family passcode to open the parent and child pages.'}
          </p>
        </div>

        {mode === 'off' ? (
          <div className="row wrap" style={{ gap: 12 }}>
            <Link className="btn btn-primary" href={next}>Carry on</Link>
            <Link className="btn btn-ghost" href="/">Home page</Link>
          </div>
        ) : (
          <form className="card col" style={{ gap: 16, padding: 'clamp(16px, 5vw, 24px)' }} method="post" action="/sign-in/attempt" onSubmit={submit} noValidate>
            <input type="hidden" name="next" value={next} />
            <div className="field">
              <label htmlFor="passcode">Family passcode</label>
              <div className="input-group" style={{ paddingInline: 12, gap: 10 }}>
                <span className="ic i-lock" aria-hidden="true" style={{ color: 'var(--text-3)' }}></span>
                <input
                  id="passcode"
                  name="passcode"
                  type={show ? 'text' : 'password'}
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  autoComplete="current-password"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={200}
                  autoFocus
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? 'passcode-error' : undefined}
                  disabled={mode === 'setup'}
                />
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShow((v) => !v)} aria-pressed={show} style={{ marginRight: -6, flex: 'none' }}>
                  {show ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <div aria-live="assertive">
              {mode === 'setup' ? (
                <div className="banner warn" id="passcode-error">
                  <span className="ic i-alert" aria-hidden="true"></span>
                  <div>Sign-in is not set up on this server yet. Whoever runs it needs to set JB_SESSION_SECRET.</div>
                </div>
              ) : error ? (
                <div className="banner neg" id="passcode-error" role="alert">
                  <span className="ic i-alert" aria-hidden="true"></span>
                  <div>{error}</div>
                </div>
              ) : null}
            </div>

            <button type="submit" className="btn btn-primary" disabled={busy || mode === 'setup'} style={{ width: '100%' }}>
              {busy ? 'Checking…' : 'Sign in'}
            </button>
            <p className="t-xs t-3" style={{ lineHeight: 1.5 }}>You stay signed in on this device for 12 hours.</p>
          </form>
        )}

        <div className="banner info">
          <span className="ic i-info" aria-hidden="true"></span>
          <div>
            This is one shared passcode for the demo, not an account for each person. In the real product a parent signs in with their own Concordium wallet.
          </div>
        </div>

        <p className="t-sm t-3" style={{ lineHeight: 1.6 }}>
          No passcode needed: <Link href="/">home page</Link>, <Link href="/check">badge check</Link>, <Link href="/merchants">for shops</Link>, <Link href="/store">Kite &amp; Pebble shop</Link>.
        </p>
      </main>
    </div>
  );
}
