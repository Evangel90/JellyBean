import type { Metadata } from 'next';
import Screen from '@/screens/StoreProduct';

export const metadata: Metadata = { title: { absolute: 'Kite & Pebble' } };

export default async function Page({ searchParams }: { searchParams: Promise<{ item?: string | string[]; agent?: string | string[] }> }) {
  const { item, agent } = await searchParams;
  const itemId = typeof item === 'string' ? item.slice(0, 64) : '';
  const agentId = typeof agent === 'string' && /^\d{1,12}$/.test(agent) ? agent : '';
  return <Screen itemId={itemId} agentId={agentId} />;
}
