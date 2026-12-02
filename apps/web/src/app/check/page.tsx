import type { Metadata } from 'next';
import Screen from '@/screens/BadgeCheck';

export const metadata: Metadata = { title: 'Check an agent badge' };

export default async function Page({ searchParams }: { searchParams: Promise<{ badge?: string | string[] }> }) {
  const { badge } = await searchParams;
  const initial = typeof badge === 'string' ? badge.slice(0, 80) : '';
  return <Screen initial={initial} />;
}
