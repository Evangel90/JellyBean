'use client';
// Frame for parent screens: side menu on desktop, top bar and tab bar on phones.
import Link from 'next/link';
import { useTheme } from '@/lib/theme';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';

const NAV = [
  ['family', '/parent', 'i-home', 'Family'],
  ['timeline', '/parent/timeline', 'i-clock', 'Timeline'],
  ['treasury', '/parent/treasury', 'i-wallet', 'Treasury'],
  ['goals', '/parent/goals', 'i-target', 'Goals'],
  ['shop', '/parent/shop', 'i-store', 'Family shop'],
  ['lessons', '/parent/lessons', 'i-book', 'Lessons'],
  ['settings', '/parent/settings', 'i-settings', 'Settings'],
];
const TABS = ['family', 'timeline', 'treasury', 'goals', 'settings'];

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
      <div className="shell">
        <aside className="side" aria-label="Main">
          <Logo href="/parent" style={{ padding: '4px 12px 22px' }} />
          {NAV.map(([key, href, icon, label]) => (
            <Link key={key} className="nav" href={href} aria-current={key === current ? 'page' : undefined}>
              <span className={`ic ${icon}`} aria-hidden="true"></span>
              {label}
            </Link>
          ))}
          <span className="spacer"></span>
          <Link className="nav" href="/check">
            <span className="ic i-shield" aria-hidden="true"></span>
            Check a badge
          </Link>
          <Link className="nav" href="/kid">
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
            <span className="testnet" style={{ marginLeft: 'auto' }}>Testnet</span>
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
            <span className="testnet" style={{ marginLeft: 'auto' }}>Testnet</span>
            <ThemeToggle />
          </header>
          <main className="page">{children}</main>
          <nav className="tabbar" aria-label="Main">
            {NAV.filter(([key]) => TABS.includes(key)).map(([key, href, icon, label]) => (
              <Link key={key} href={href} aria-current={key === current ? 'page' : undefined}>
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
