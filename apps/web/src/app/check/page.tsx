import type { Metadata } from 'next';
import Screen from '@/screens/BadgeCheck';

export const metadata: Metadata = { title: "Check an agent badge — JellyBean" };

export default function Page() {
  return <Screen />;
}
