import type { Metadata } from 'next';
import Screen from '@/screens/StoreProduct';

export const metadata: Metadata = { title: { absolute: 'Kite & Pebble' } };

export default async function Page({ searchParams }: { searchParams: Promise<{ item?: string | string[] }> }) {
  const { item } = await searchParams;
  const itemId = typeof item === 'string' ? item.slice(0, 64) : '';
  return <Screen itemId={itemId} />;
}
