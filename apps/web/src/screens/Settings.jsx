'use client';
// Settings: only what is real in this build. Appearance, the accounts behind the family, and the network.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Amount, Banner, CopyButton, ExplorerLink } from '@/components/Bits';
import { ParentShell } from '@/components/ParentShell';
import { signerOf } from '@/lib/familyme';
import { ccd, useApi } from '@/lib/live';
import { setTheme, useTheme } from '@/lib/theme';

const THEMES = [['light', 'Light'], ['dark', 'Dark'], ['', 'Match device']];
const MORE = [
  ['/parent/shop', 'i-store', 'Family shop', 'Things and treats you sell to your children'],
  ['/parent/lessons', 'i-book', 'Lessons', 'Money lessons and the reward for finishing one'],
  ['/parent/onboarding', 'i-shield', 'Prove you are over 18', 'How the adult proof works and where it stands'],
  ['/check', 'i-qr', 'Check a badge', 'What a shop sees when it looks up an agent'],
  ['/kid', 'i-chat', 'Child view', 'The screens your child uses'],
  ['/merchants', 'i-bag', 'Guide for shops', 'How a shop adds the badge check'],
];

function storedTheme() {
  try {
    const stored = window.localStorage.getItem('jb-theme');
    return stored === 'light' || stored === 'dark' ? stored : '';
  } catch {
    return '';
  }
}

function Account({ label, note, account, children }) {
  return (
    <div className="col" style={{ gap: 6, padding: '14px 0', borderBottom: '1px solid var(--border)' }}>
      <div className="row between wrap" style={{ gap: '4px 12px' }}>
        <strong>{label}</strong>
        {children}
      </div>
      <span className="t-xs t-3">{note}</span>
      <div className="row wrap" style={{ gap: '6px 12px' }}>
        <span className="t-mono t-sm" style={{ overflowWrap: 'anywhere', minWidth: 0 }}>{account.address}</span>
        <CopyButton value={account.address} label={`Copy ${label.toLowerCase()} address`} />
        <ExplorerLink href={account.url}>View on explorer</ExplorerLink>
      </div>
    </div>
  );
}

export default function Settings() {
  const { data, error, loading, reload } = useApi('/family');
  const theme = useTheme();
  // What the person chose on this device: 'light', 'dark' or '' (follow the device). Known only after mount.
  const [choice, setChoice] = useState(null);
  // Read again whenever the theme changes, so the header's toggle and this control never disagree.
  useEffect(() => setChoice(storedTheme()), [theme]);
  const choose = (value) => {
    setTheme(value || null);
    setChoice(value);
  };

  return (
    <ParentShell current="settings" title="Settings" crumbs={[{ label: 'Settings' }]}>
      <div className="col" style={{ gap: 4 }}>
        <h1 className="t-h2">Settings</h1>
        <p className="t-2">Appearance on this device, and the accounts behind your family.</p>
      </div>

      <nav className="card col show-narrow" id="more" aria-label="More pages" style={{ gap: 4, paddingBlock: 12, scrollMarginTop: 76 }}>
        <h2 className="t-label" style={{ padding: '4px 0' }}>More pages</h2>
        {MORE.map(([href, icon, label, note]) => (
          <Link key={href} href={href} className="row" style={{ gap: 12, minHeight: 56, textDecoration: 'none', color: 'var(--text)', borderTop: '1px solid var(--border)' }}>
            <span className={`ic ${icon}`} aria-hidden="true" style={{ color: 'var(--brand)' }}></span>
            <span className="grow">
              <span style={{ display: 'block', fontWeight: 650 }}>{label}</span>
              <span className="t-xs t-3" style={{ display: 'block' }}>{note}</span>
            </span>
            <span className="ic i-chevron sm" aria-hidden="true" style={{ color: 'var(--text-3)' }}></span>
          </Link>
        ))}
      </nav>

      <div className="split">
        <div className="col" style={{ gap: 20 }}>
          <section className="card col" style={{ gap: 4 }} aria-live="polite">
            <h2 className="t-h4">Accounts</h2>
            <p className="t-sm t-2">Both are public accounts on Concordium. Anyone can look them up; nobody can move money from them without the key.</p>
            {loading && !data ? <div className="sk" style={{ height: 150, marginTop: 12 }} role="status" aria-label="Loading accounts"></div> : null}
            {error && !data ? (
              <Banner kind="neg"><strong>The accounts could not be loaded.</strong> {error.message}. <button type="button" className="btn btn-ghost btn-sm" onClick={reload}>Try again</button></Banner>
            ) : null}
            {data ? (
              <>
                <Account label="Parent account" note={data.agents.length === 0 ? 'Will own your family’s agents in the Agent Registry and sign every rule change. You have no agents yet.' : `Owns your family’s ${data.agents.length === 1 ? 'agent' : `${data.agents.length} agents`} in the Agent Registry and signs every rule change.`} account={data.parent} />
                <Account label="Family jar" note={signerOf(data) === 'wallet' ? 'Pays allowances, top-ups and lesson rewards. You fund it from your wallet.' : 'Pays allowances, top-ups and lesson rewards.'} account={data.treasury}>
                  <Amount value={ccd(data.treasury.balanceMicroCcd)} />
                </Account>
                <div className="row wrap" style={{ paddingTop: 14 }}>
                  <Link className="btn btn-secondary btn-sm" href="/parent/treasury">Open the family jar</Link>
                  <Link className="btn btn-ghost btn-sm" href="/parent/onboarding">Adult proof</Link>
                </div>
              </>
            ) : null}
          </section>

          {data && signerOf(data) === 'server' ? (
            <Banner kind="info" icon="i-info">
              <strong>Demo family.</strong> This is the sample family. The server holds its parent key and signs for it, so there
              is no wallet to connect here. Sign out and connect your own wallet to set up your family.
            </Banner>
          ) : null}
          {data && signerOf(data) === 'wallet' ? (
            <Banner kind="info" icon="i-wallet">
              <strong>Your wallet signs for the parent account.</strong> Its key never leaves the wallet. The family jar is an
              account this server holds for your family, so allowances and rewards can be paid without asking you each time.
            </Banner>
          ) : null}
        </div>

        <aside className="col aside-grid" style={{ gap: 20 }}>
          <section className="card col" style={{ gap: 12 }}>
            <h2 className="t-h4">Appearance</h2>
            <div className="seg" role="group" aria-label="Theme" style={{ alignSelf: 'flex-start' }}>
              {THEMES.map(([value, label]) => (
                <button key={label} type="button" aria-pressed={choice === value} onClick={() => choose(value)}>{label}</button>
              ))}
            </div>
            <span className="t-xs t-3">Showing the {theme} theme. The choice is remembered on this device only.</span>
          </section>
          <section className="card col" style={{ gap: 10 }}>
            <div className="row between wrap"><h2 className="t-h4">Network</h2><span className="testnet">Testnet</span></div>
            <p className="t-sm t-2">
              JellyBean runs on the Concordium test network. CCD here has no real value, and a payment takes 10 to 35 seconds
              to confirm.
            </p>
          </section>
          <section className="card col" style={{ gap: 10 }}>
            <h2 className="t-h4">Sign out</h2>
            <p className="t-sm t-2">Ends this session on this device. To come back, connect your wallet again or open the demo.</p>
            {/* A plain link on purpose: the sign-out route must not be prefetched. */}
            <a className="btn btn-danger-outline btn-sm" href="/sign-out" style={{ alignSelf: 'flex-start' }}>Sign out</a>
          </section>
        </aside>
      </div>
    </ParentShell>
  );
}
