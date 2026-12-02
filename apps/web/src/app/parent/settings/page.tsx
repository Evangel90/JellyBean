import type { Metadata } from 'next';
import Screen from '@/screens/Settings';

export const metadata: Metadata = { title: "Settings" };

export default function Page() {
  return <Screen />;
}
