import type { Metadata } from 'next';
import Screen from '@/screens/Timeline';

export const metadata: Metadata = { title: "Timeline" };

export default function Page() {
  return <Screen />;
}
