import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import Screen from '@/screens/ChildWho';
import { FAMILY_COOKIE, familySession, isAddress, isSandbox } from '@/lib/family';
import { KID_COOKIE, kidOf, safeKidNext } from '@/lib/kidmode';
import { SESSION_COOKIE, gate } from '@/lib/session';

export const metadata: Metadata = { title: 'Who is here?' };
export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string | string[]; parent?: string | string[] }> }) {
  const { next, parent } = await searchParams;
  const jar = await cookies();
  const settings = gate();
  const family = familySession(jar.get(FAMILY_COOKIE)?.value, jar.get(SESSION_COOKIE)?.value, settings);
  const current = kidOf(jar.get(KID_COOKIE)?.value, family);
  // What a grown-up has to do to leave child mode: sign with the family's wallet, type the demo's passcode, or nothing (a demo sandbox).
  const unlock = isAddress(family) ? 'wallet' : settings.on && !isSandbox(family) ? 'passcode' : 'open';
  return <Screen next={safeKidNext(next)} current={current} wantsParent={parent === '1'} unlock={unlock} address={unlock === 'wallet' ? family : null} />;
}
