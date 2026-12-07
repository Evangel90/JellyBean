import type { Metadata } from 'next';
import Screen from '@/screens/Simulated';

export const metadata: Metadata = { title: 'Simulated transaction', robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ tx?: string | string[]; account?: string | string[] }> }) {
  const { tx, account } = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === 'string' && v.length <= 120 ? v : null);
  return <Screen tx={one(tx)} account={one(account)} />;
}
