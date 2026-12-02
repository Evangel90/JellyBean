import type { Metadata } from 'next';
import Screen from '@/screens/Goals';

export const metadata: Metadata = { title: "Shared goals — JellyBean" };

export default function Page() {
  return <Screen />;
}
