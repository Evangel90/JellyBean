'use client';
// A short guide to getting the Concordium browser wallet and a testnet account, for a parent who
// wants to sign in with their own wallet. Public: it is linked from the sign-in page.
import Link from 'next/link';
import { Logo } from '@/components/Logo';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useTheme } from '@/lib/theme';

// The steps, in one place so the wording can be corrected here and nowhere else.
// THE EXACT WORDING IS STILL BEING CONFIRMED against the wallet itself: menu names may differ.
// No links to stores or faucets are given on purpose; only Concordium's own documentation is linked.
const STEPS = [
  {
    title: 'Install the extension',
    text: 'Add “Concordium Wallet” from the Chrome Web Store. It works on a computer in Chrome, Edge, Brave and Opera; there is no phone version of the extension. Check that the publisher is Concordium before you install.',
  },
  {
    title: 'Choose Testnet',
    text: 'Pick Testnet during the wallet’s first steps, or later from its menu (top right), under Network. The wallet turns green on Testnet. JellyBean runs on Testnet only, where CCD has no real value. Identities and accounts on Testnet are separate from Mainnet.',
  },
  {
    title: 'Create an identity',
    text: 'In the wallet, request an identity and choose “Test IDP (Personal)”. The identity is what lets the wallet later prove you are over 18 without showing your birthdate.',
  },
  {
    title: 'Create an account',
    text: 'Click Create account, select the identity you just made, and confirm. The account’s address is how JellyBean knows your family, and the account will own your children’s agents.',
  },
  {
    title: 'Get test CCD',
    text: 'Open the account, go to Activity and choose “Request CCD”. It gives 20,000 test CCD once per account, and only while the account has received nothing else, so do this first. Registering an agent costs about 50 test CCD in network fees, and each later change about 15 to 25.',
  },
  {
    title: 'Come back and connect',
    text: 'Return to the sign-in page and choose “Connect your Concordium wallet”. The wallet asks whether this site may connect, then asks you to sign a short message. That signs you in.',
  },
];

const DOCS = 'https://docs.concordium.com';

export default function WalletSetup() {
  const theme = useTheme();
  return (
    <div className="jb" data-theme={theme} style={{ width: '100%', minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <nav style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '18px clamp(16px, 4vw, 56px)', borderBottom: '1px solid var(--border)' }}>
        <Logo href="/" />
        <span className="testnet" style={{ marginLeft: 'auto' }}>Testnet</span>
        <ThemeToggle />
      </nav>

      <main id="main" style={{ flex: 1, width: '100%', maxWidth: 680, margin: '0 auto', padding: 'clamp(24px, 6vw, 56px) clamp(16px, 4vw, 24px)', display: 'flex', flexDirection: 'column', gap: 24, boxSizing: 'border-box' }}>
        <div className="col" style={{ gap: 10 }}>
          <h1 className="t-h1">Get the Concordium wallet</h1>
          <p className="t-lead">
            To set up your own family you need the Concordium Wallet browser extension and an account on Testnet. It is free and
            takes about ten minutes.
          </p>
        </div>

        <section className="card col" style={{ gap: 20 }} aria-label="Steps">
          <ol className="steps">
            {STEPS.map((step, i) => (
              <li key={step.title}>
                <span className="dot" aria-hidden="true">{i + 1}</span>
                <div className="col" style={{ gap: 4, minWidth: 0 }}>
                  <div className="t"><span className="sr-only">Step {i + 1}: </span>{step.title}</div>
                  <div className="t-sm t-2" style={{ lineHeight: 1.55 }}>{step.text}</div>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <div className="banner info">
          <span className="ic i-info" aria-hidden="true"></span>
          <div>
            The wallet’s own menus are the authority if anything here reads differently. Concordium’s documentation covers the
            wallet, identities, accounts and test CCD in full: <a href={DOCS} target="_blank" rel="noreferrer">docs.concordium.com</a>.
          </div>
        </div>

        <div className="row wrap" style={{ gap: 12 }}>
          <Link className="btn btn-primary" href="/sign-in">Back to sign-in</Link>
          <Link className="btn btn-ghost" href="/">Home page</Link>
        </div>

        <p className="t-sm t-3" style={{ lineHeight: 1.6 }}>
          Only want to look around? The sign-in page also has “Try the demo”, a sample family that needs no wallet.
        </p>
      </main>
    </div>
  );
}
