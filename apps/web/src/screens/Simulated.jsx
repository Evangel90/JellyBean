'use client';
// Where links to a block explorer go for something that happened in a demo sandbox: a transaction that
// was simulated and never sent, or an account that exists only in the sandbox. There is nothing on chain
// to show, so this page says so plainly.
import Link from 'next/link';
import { Bean } from '@/components/art/Bean';
import { Logo } from '@/components/Logo';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useTheme } from '@/lib/theme';

export default function Simulated({ tx, account }) {
  const theme = useTheme();
  const what = account && !tx ? 'account' : 'transaction';
  const id = tx ?? account;
  return (
    <div className="jb" data-theme={theme} style={{ width: '100%', minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <nav style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '18px clamp(16px, 4vw, 56px)', borderBottom: '1px solid var(--border)' }}>
        <Logo href="/" />
        <span className="pill" style={{ marginLeft: 'auto' }}>Demo sandbox</span>
        <ThemeToggle />
      </nav>
      <main style={{ flex: 1, width: '100%', maxWidth: 560, margin: '0 auto', padding: 'clamp(24px, 6vw, 56px) clamp(16px, 4vw, 24px)', display: 'flex', flexDirection: 'column', gap: 18, boxSizing: 'border-box' }}>
        <Bean color="sky" face mood="happy" size={72} rotate={6} />
        <h1 className="t-h2">{what === 'account' ? 'This account only exists in your demo' : 'This transaction was simulated'}</h1>
        <p className="t-lead" style={{ margin: 0 }}>
          {what === 'account'
            ? 'It was made in your private copy of the demo family. It is not on Concordium, so there is no explorer page for it.'
            : 'It happened in your private copy of the demo family. Nothing was sent to a blockchain and nothing was spent, so there is no explorer page for it.'}
        </p>
        <p className="t-sm t-2" style={{ margin: 0, lineHeight: 1.6 }}>
          In the demo, everything else is real: the agents and their badges are registered on Concordium Testnet, the shops check
          each agent’s rules before they sell, and the chat is a real AI agent. Only the payments and changes are pretend. A family that
          signs in with its own Concordium wallet makes real testnet transactions.
        </p>
        {id ? (
          <div className="card" style={{ padding: 14, overflowWrap: 'anywhere' }}>
            <span className="t-xs t-3">Simulated {what}</span>
            <div className="t-mono t-sm">{id}</div>
          </div>
        ) : null}
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          <Link className="btn btn-primary" href="/parent">Back to the demo</Link>
          <Link className="btn btn-ghost" href="/">Home</Link>
        </div>
      </main>
    </div>
  );
}
