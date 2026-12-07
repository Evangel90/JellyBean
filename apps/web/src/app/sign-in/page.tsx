import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import Screen from '@/screens/SignIn';
import { FAMILY_COOKIE, familySession, isAddress } from '@/lib/family';
import { SESSION_COOKIE, gate, safeNext } from '@/lib/session';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false } };
export const dynamic = 'force-dynamic';

const ERRORS: Record<string, string> = {
  wrong: 'That passcode is not right.',
  wait: 'Too many wrong tries. Wait a few minutes, then try again.',
  setup: 'The demo is not set up on this server yet: JB_SESSION_SECRET is missing.',
};

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string | string[]; error?: string | string[]; demo?: string | string[] }> }) {
  const { next, error, demo } = await searchParams;
  const to = safeNext(typeof next === 'string' ? next : undefined);
  const settings = gate();
  const jar = await cookies();
  // Already signed in with a wallet: nothing to ask for. Someone looking around the demo is shown the
  // page, so they can connect their own wallet (which replaces the demo session) without signing out first.
  const current = familySession(jar.get(FAMILY_COOKIE)?.value, jar.get(SESSION_COOKIE)?.value, settings);
  if (isAddress(current)) redirect(to);
  // How the demo family opens on this server: straight away, with the passcode, or not at all yet.
  const demoMode = !settings.on ? 'open' : settings.ready ? 'passcode' : 'setup';
  const demoError = typeof error === 'string' ? ERRORS[error] ?? '' : '';
  return <Screen next={to} demo={demoMode} initialError={demoError} startOnDemo={demo === '1' || Boolean(demoError)} inDemo={Boolean(current)} />;
}
