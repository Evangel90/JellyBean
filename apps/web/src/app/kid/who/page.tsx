import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import Screen from '@/screens/ChildWho';
import { KID_COOKIE, kidOf, safeKidNext } from '@/lib/kidmode';
import { gate } from '@/lib/session';

export const metadata: Metadata = { title: 'Who is here?' };
export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string | string[]; parent?: string | string[] }> }) {
  const { next, parent } = await searchParams;
  const current = kidOf((await cookies()).get(KID_COOKIE)?.value);
  return <Screen next={safeKidNext(next)} current={current} wantsParent={parent === '1'} needsPasscode={gate().on} />;
}
