import type { Metadata } from 'next';
import Screen from '@/screens/Goals';

export const metadata: Metadata = { title: 'Shared goals' };

export default function Page() {
  return <Screen />;
}
