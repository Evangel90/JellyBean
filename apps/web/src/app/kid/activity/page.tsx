import type { Metadata } from 'next';
import Screen from '@/screens/ChildActivity';

export const metadata: Metadata = { title: "My activity" };

export default function Page() {
  return <Screen />;
}
