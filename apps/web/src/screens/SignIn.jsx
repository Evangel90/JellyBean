'use client';
// Sign-in. Two ways in:
//  - your own family: connect the Concordium browser wallet and sign a short message with it.
//    The wallet holds your key; this site never sees it.
//  - the demo: a sample family on testnet whose keys this server holds. Where the server has a
//    family passcode, it is asked for here, and it guards the demo only.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Bean } from '@/components/art/Bean';
import { Logo } from '@/components/Logo';
import { ThemeToggle } from '@/components/ThemeToggle';
import { shortHash } from '@/lib/live';
import { useTheme } from '@/lib/theme';
import { connect, detect, signIn } from '@/lib/wallet';

function Problem({ id, kind = 'neg', children }) {
  return (
    <div className={`banner ${kind}`} id={id} role="alert">
      <span className="ic i-alert" aria-hidden="true"></span>
      <div>{children}</div>
    </div>
  );
}

/** Connect the wallet, sign the message, go in. */
function WalletChoice({ next }) {
  // 'checking' until we know whether the extension is there; then 'ready' or 'absent'.
  const [found, setFound] = useState('checking');
  const [step, setStep] = useState('idle'); // idle | connecting | signing | checking
  const [account, setAccount] = useState(null);
  const [problem, setProblem] = useState(null); // { code, text }

  const look = () => {
    setFound('checking');
    detect().then((ok) => setFound(ok ? 'ready' : 'absent'));
  };
  useEffect(look, []);

  const start = async () => {
    if (step !== 'idle') return;
    setProblem(null);
    try {
      setStep('connecting');
      const address = await connect();
      setAccount(address);
      setStep('signing');
      const done = await signIn(address, next);
      setStep('checking');
      // A full page load, so every page starts with the new session.
      window.location.assign(done.next ?? next);
    } catch (err) {
      // A WalletError has a code; anything else is the server's answer, already in plain words.
      const fromWallet = err?.name === 'WalletError';
      if (fromWallet && err.code === 'not_installed') setFound('absent');
      setProblem({ code: (fromWallet ? err.code : err?.code) ?? 'failed', text: err?.message ?? 'Sign-in did not work. Please try again.' });
      setStep('idle');
    }
  };

  const busy = step !== 'idle';
  const label = step === 'connecting' ? 'Waiting for your wallet…' : step === 'signing' ? 'Approve the message in your wallet…' : step === 'checking' ? 'Signing you in…' : 'Connect wallet';

  return (
    <section className="card col" style={{ gap: 14, padding: 'clamp(16px, 5vw, 24px)' }} aria-labelledby="wallet-title">
      <div className="col" style={{ gap: 6 }}>
        <h2 className="t-h4" id="wallet-title">Connect your Concordium wallet</h2>
        <p className="t-sm t-2" style={{ margin: 0 }}>
          For your own family. Your wallet signs a short message to show the account is yours, and later asks you to approve each
          change you make. Your key stays in the wallet.
        </p>
      </div>

      {found === 'absent' ? (
        <div className="well col" style={{ gap: 10 }} role="status">
          <strong className="t-sm">The Concordium Wallet extension was not found in this browser.</strong>
          <span className="t-sm t-2">
            It is a free browser extension for Chrome and browsers built on it. Install it, switch it to Testnet and create an
            account, then come back to this page.
          </span>
          <div className="row wrap" style={{ gap: 8 }}>
            <Link className="btn btn-primary btn-sm" href="/wallet-setup">How to get the wallet</Link>
            <button type="button" className="btn btn-ghost btn-sm" onClick={look}>I have installed it, check again</button>
          </div>
        </div>
      ) : (
        <button type="button" className="btn btn-primary" onClick={start} disabled={busy || found === 'checking'} style={{ width: '100%' }}>
          <span className="ic i-wallet" aria-hidden="true"></span>{found === 'checking' ? 'Looking for your wallet…' : label}
        </button>
      )}

      <div aria-live="assertive">
        {problem ? (
          <Problem id="wallet-error" kind={problem.code === 'rejected' || problem.code === 'wrong_network' || problem.code === 'locked' ? 'warn' : 'neg'}>
            {problem.text}
            {problem.code === 'wrong_network' || problem.code === 'no_account' ? <> <Link href="/wallet-setup">See the wallet guide</Link>.</> : null}
          </Problem>
        ) : null}
      </div>

      <p className="t-xs t-3" style={{ lineHeight: 1.5, margin: 0 }}>
        {account && busy ? <>Account <span className="t-mono">{shortHash(account)}</span>. </> : null}
        Signing the message sends no transaction and costs nothing. JellyBean runs on Concordium Testnet, so the wallet must be on Testnet.{' '}
        {found === 'absent' ? null : <Link href="/wallet-setup">New to the wallet?</Link>}
      </p>
    </section>
  );
}

/** The demo family: straight in, or behind the family passcode where the server has one. */
function DemoChoice({ next, mode, initialError, autoFocus }) {
  const [passcode, setPasscode] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);

  const submit = async (e) => {
    e.preventDefault();
    if (busy || mode === 'setup') return;
    if (mode === 'passcode' && !passcode.trim()) return setError('Type the family passcode first.');
    setBusy(true);
    setError('');
    try {
      const res = await fetch(mode === 'passcode' ? '/sign-in/attempt' : '/sign-in/demo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ passcode, next }) });
      const body = await res.json().catch(() => null);
      if (res.ok && body?.ok) {
        // A full page load, so every page starts with the new session.
        window.location.assign(body.next ?? next);
        return;
      }
      setError(body?.text ?? body?.error ?? 'Sign-in did not work. Please try again.');
    } catch {
      setError('The sign-in request could not be sent. Check your connection and try again.');
    }
    setBusy(false);
  };

  return (
    // Works as a plain form post too, for a browser without JavaScript.
    <form className="card col" id="demo" style={{ gap: 14, padding: 'clamp(16px, 5vw, 24px)' }} method="post" action={mode === 'passcode' ? '/sign-in/attempt' : '/sign-in/demo'} onSubmit={submit} noValidate aria-labelledby="demo-title">
      <input type="hidden" name="next" value={next} />
      <div className="col" style={{ gap: 6 }}>
        <h2 className="t-h4" id="demo-title">Try the demo</h2>
        <p className="t-sm t-2" style={{ margin: 0 }}>
          A sample family on Concordium Testnet, with two children and their agents already set up. This server holds the demo
          family’s keys and signs for it, so there is no wallet to connect. Everyone who opens the demo shares the same family.
        </p>
      </div>

      {mode === 'passcode' ? (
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
              autoFocus={autoFocus}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'passcode-error' : 'passcode-hint'}
            />
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShow((v) => !v)} aria-pressed={show} style={{ marginRight: -6, flex: 'none' }}>
              {show ? 'Hide' : 'Show'}
            </button>
          </div>
          <span className="hint" id="passcode-hint">The demo on this server is behind one shared passcode. It is not needed for your own wallet.</span>
        </div>
      ) : null}

      <div aria-live="assertive">
        {mode === 'setup' ? (
          <Problem id="passcode-error" kind="warn">The demo is not set up on this server yet. Whoever runs it needs to set JB_SESSION_SECRET.</Problem>
        ) : error ? (
          <Problem id="passcode-error">{error}</Problem>
        ) : null}
      </div>

      <button type="submit" className="btn btn-secondary" disabled={busy || mode === 'setup'} style={{ width: '100%' }}>
        {busy ? 'Opening…' : mode === 'passcode' ? 'Open the demo' : 'Try the demo'}
      </button>
    </form>
  );
}

/**
 * @param next          where to go once signed in
 * @param demo          how the demo opens here: 'open' | 'passcode' | 'setup' (server not configured)
 * @param initialError  a demo sign-in error carried back from a plain form post
 * @param startOnDemo   the visitor came for the demo, so the keyboard starts in its passcode field
 */
export default function SignIn({ next = '/parent', demo = 'open', initialError = '', startOnDemo = false }) {
  const theme = useTheme();
  return (
    <div className="jb" data-theme={theme} style={{ width: '100%', minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <nav style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '18px clamp(16px, 4vw, 56px)', borderBottom: '1px solid var(--border)' }}>
        <Logo href="/" />
        <span className="testnet" style={{ marginLeft: 'auto' }}>Testnet</span>
        <ThemeToggle />
      </nav>

      <main style={{ flex: 1, width: '100%', maxWidth: 520, margin: '0 auto', padding: 'clamp(24px, 6vw, 56px) clamp(16px, 4vw, 24px)', display: 'flex', flexDirection: 'column', gap: 20, boxSizing: 'border-box' }}>
        <div className="col" style={{ gap: 12, alignItems: 'flex-start' }}>
          <Bean color="grape" face mood="happy" size={76} rotate={-8} />
          <h1 className="t-h1">Sign in</h1>
          <p className="t-lead">Use your own Concordium wallet to set up your family, or look around the demo family first.</p>
        </div>

        <WalletChoice next={next} />
        <DemoChoice next={next} mode={demo} initialError={initialError} autoFocus={startOnDemo} />

        <p className="t-sm t-3" style={{ lineHeight: 1.6 }}>
          You stay signed in on this device for 12 hours. No sign-in needed: <Link href="/">home page</Link>, <Link href="/check">badge check</Link>, <Link href="/merchants">for shops</Link>, <Link href="/store">Kite &amp; Pebble shop</Link>.
        </p>
      </main>
    </div>
  );
}
