import type { Metadata } from 'next';
import Screen from '@/screens/ChildGoals';

export const metadata: Metadata = { title: 'Goals' };

export default async function Page({ searchParams }: { searchParams: Promise<{ agent?: string | string[] }> }) {
  const { agent } = await searchParams;
  const tokenId = typeof agent === 'string' && /^\d{1,12}$/.test(agent) ? agent : '1628';
  return <Screen tokenId={tokenId} />;
}
