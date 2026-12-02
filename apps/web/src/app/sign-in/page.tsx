import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import Screen from '@/screens/SignIn';
import { SESSION_COOKIE, gate, safeNext, signedIn } from '@/lib/session';

export const metadata: Metadata = { title: 'Family sign-in', robots: { index: false } };
export const dynamic = 'force-dynamic';

const ERRORS: Record<string, string> = {
  wrong: 'That passcode is not right.',
  wait: 'Too many wrong tries. Wait a few minutes, then try again.',
  setup: 'Sign-in is not set up on this server yet: JB_SESSION_SECRET is missing.',
};

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string | string[]; error?: string | string[] }> }) {
  const { next, error } = await searchParams;
  const to = safeNext(typeof next === 'string' ? next : undefined);
  const settings = gate();
  // Already in, or no passcode on this copy: nothing to ask for.
  if (settings.on && settings.ready && signedIn((await cookies()).get(SESSION_COOKIE)?.value, settings)) redirect(to);
  const mode = !settings.on ? 'off' : settings.ready ? 'ask' : 'setup';
  return <Screen next={to} mode={mode} initialError={typeof error === 'string' ? ERRORS[error] ?? '' : ''} />;
}
