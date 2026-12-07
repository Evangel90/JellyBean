'use client';
// Frame for every child screen: greeting bar on top, five big destinations.
// On phones and tablets the destinations sit in a bar at the bottom; on wide screens they move to the side.
import Link from 'next/link';
import { useTheme } from '@/lib/theme';
import { BeanFace } from './BeanFace';
import { MusicToggle } from '@/components/kid/MusicToggle';
import { ThemeToggle } from './ThemeToggle';
import { SandboxBanner } from './SandboxBanner';

const TABS = [
  ['home', '/kid', 'i-home', 'Home'],
  ['chat', '/kid/chat', 'i-chat', 'Talk'],
  ['shop', '/kid/shop', 'i-store', 'Shop'],
  ['goals', '/kid/goals', 'i-target', 'Goals'],
  ['activity', '/kid/activity', 'i-clock', 'My jar'],
];

export const DEFAULT_AGENT = '1628';

/** Keeps the chosen agent in the address when moving between child screens. */
export const kidHref = (path, agent) => (agent && agent !== DEFAULT_AGENT ? `${path}${path.includes('?') ? '&' : '?'}agent=${agent}` : path);

/**
 * @param current  key of the active destination: home | chat | shop | goals | activity
 * @param agent    agent token id (string). Defaults to the demo child.
 * @param title    what the top bar says, e.g. "Hi, Maya!"
 * @param avatar   bean flavour for the child's avatar
 * @param back     optional path for a back button (used by full-screen flows such as a lesson)
 * @param aside    optional node shown at the right of the top bar (for example the jar balance)
 */
export function ChildShell({ current, agent = DEFAULT_AGENT, title, avatar = 'tangerine', back, aside, children }) {
  const theme = useTheme();
  return (
    <div className="jb child kid" data-theme={theme}>
      <a className="skip" href="#main">Skip to content</a>
      <nav className="kid-nav" aria-label="Main">
        {TABS.map(([key, path, icon, label]) => (
          <Link key={key} href={kidHref(path, agent)} aria-current={key === current ? 'page' : undefined}>
            <span className={`ic ${icon} lg`} aria-hidden="true"></span>
            {label}
          </Link>
        ))}
      </nav>
      <div className="kid-body">
        <header className="kid-top">
          {back ? (
            <Link className="btn btn-ghost btn-icon" href={kidHref(back, agent)} aria-label="Back">
              <span className="ic i-chevron lg" aria-hidden="true" style={{ transform: 'rotate(180deg)' }}></span>
            </Link>
          ) : (
            <a href="/kid/who" aria-label="Switch to someone else" title="Switch to someone else" style={{ display: 'inline-flex', borderRadius: '50%' }}><BeanFace className={`av-${avatar}`} /></a>
          )}
          <strong className="kid-title">{title}</strong>
          <span className="kid-top-right">
            {aside}
            <span className="testnet hide-phone">Testnet</span>
            <MusicToggle />
            <ThemeToggle />
          </span>
        </header>
        <main className="kid-main" id="main"><SandboxBanner kid />{children}</main>
      </div>
    </div>
  );
}
