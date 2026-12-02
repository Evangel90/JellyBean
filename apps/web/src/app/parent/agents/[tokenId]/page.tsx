import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Screen from '@/screens/AgentDetail';

export const metadata: Metadata = { title: 'Agent' };

export default async function Page({ params }: { params: Promise<{ tokenId: string }> }) {
  const { tokenId } = await params;
  if (!/^\d+$/.test(tokenId)) notFound();
  return <Screen tokenId={tokenId} />;
}
