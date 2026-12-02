import type { Metadata } from 'next';
import Screen from '@/screens/Timeline';

export const metadata: Metadata = { title: "Timeline — JellyBean" };

export default function Page() {
  return <Screen />;
}
