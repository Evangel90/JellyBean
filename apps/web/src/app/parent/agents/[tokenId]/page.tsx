import type { Metadata } from 'next';
import Screen from '@/screens/AgentDetail';

export const metadata: Metadata = { title: "Bean — agent detail" };

export default function Page() {
  return <Screen />;
}
