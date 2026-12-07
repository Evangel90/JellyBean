'use client';
// Frame for parent screens. Desktop: full side menu. Tablet: the menu collapses to an icon rail.
// Phone: a top bar and a five-slot tab bar; the pages that do not fit are listed under "More" (Settings).
import Link from 'next/link';
import { useTheme } from '@/lib/theme';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';
import { FamilyBadge } from './wallet/FamilyBadge';
import { WalletSigner } from './wallet/WalletSigner';
import { SandboxBanner } from './SandboxBanner';

const NAV = [
  ['family', '/parent', 'i-home', 'Family'],
  ['timeline', '/parent/timeline', 'i-clock', 'Timeline'],
  ['treasury', '/parent/treasury', 'i-wallet', 'Family jar'],
  ['goals', '/parent/goals', 'i-target', 'Goals'],
  ['shop', '/parent/shop', 'i-store', 'Family shop'],
  ['lessons', '/parent/lessons', 'i-book', 'Lessons'],
  ['proof', '/parent/onboarding', 'i-shield', 'Adult proof'],
  ['settings', '/parent/settings', 'i-settings', 'Settings'],
];
const TABS = ['family', 'timeline', 'treasury', 'goals', 'settings'];
// Menu entries with no tab of their own light up "More" on phones.
const tabFor = (current) => (TABS.includes(current) ? current : 'settings');

/**
 * @param current  key of the active menu entry
 * @param title    short title for the phone top bar
 * @param back     where the phone back button goes, if any
 * @param crumbs   breadcrumb for the desktop top bar: [{ label, href? }]
 */
export function ParentShell({ current, title, back, crumbs = [], children }) {
  const theme = useTheme();
  return (
    <div className="jb" data-theme={theme} style={{ width: '100%' }}>
      <a className="skip" href="#main">Skip to content</a>
      <div className="shell">
        <aside className="side" aria-label="Main">
          <Logo href="/parent" style={{ padding: '4px 12px 22px' }} />
          {NAV.map(([key, href, icon, label]) => (
            <Link key={key} className="nav" href={href} title={label} aria-current={key === current ? 'page' : undefined}>
              <span className={`ic ${icon}`} aria-hidden="true"></span>
              {label}
            </Link>
          ))}
          <span className="spacer"></span>
          <Link className="nav" href="/check" title="Check a badge">
            <span className="ic i-shield" aria-hidden="true"></span>
            Check a badge
          </Link>
          <Link className="nav" href="/kid" title="Child view">
            <span className="ic i-chat" aria-hidden="true"></span>
            Child view
          </Link>
        </aside>
        <div className="main">
          <header className="mbar">
            {back ? (
              <Link className="btn btn-ghost btn-icon" href={back} aria-label="Back">
                <span className="ic i-chevron" aria-hidden="true" style={{ transform: 'rotate(180deg)' }}></span>
              </Link>
            ) : null}
            <strong>{title}</strong>
            <span className="row" style={{ marginLeft: 'auto', gap: 6, flex: 'none' }}>
              <FamilyBadge compact />
            </span>
            <ThemeToggle />
          </header>
          <header className="topbar">
            {crumbs.map((crumb, i) => (
              <span key={crumb.label} className="row" style={{ gap: 8 }}>
                {i > 0 ? <span className="ic i-chevron sm" aria-hidden="true" style={{ color: 'var(--text-3)' }}></span> : null}
                {crumb.href ? (
                  <Link href={crumb.href} className="t-sm" style={{ color: 'var(--text-3)' }}>{crumb.label}</Link>
                ) : (
                  <span className="t-sm" style={{ fontWeight: 600 }}>{crumb.label}</span>
                )}
              </span>
            ))}
            <span className="row wrap" style={{ marginLeft: 'auto', gap: 12 }}>
              <FamilyBadge />
              <span className="testnet">Testnet</span>
            </span>
            <ThemeToggle />
          </header>
          <main className="page" id="main"><SandboxBanner />{children}</main>
          {/* Asks the parent's wallet to sign whatever a page has started. Does nothing for the demo family. */}
          <WalletSigner />
          <nav className="tabbar" aria-label="Main">
            {NAV.filter(([key]) => TABS.includes(key)).map(([key, href, icon, label]) => (
              <Link key={key} href={key === 'settings' && current !== 'settings' ? '/parent/settings#more' : href} aria-current={key === current ? 'page' : key === tabFor(current) ? 'true' : undefined}>
                <span className={`ic ${icon}`} aria-hidden="true"></span>
                {key === 'settings' ? 'More' : label}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </div>
  );
}
