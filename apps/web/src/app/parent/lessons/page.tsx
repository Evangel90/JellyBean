import type { Metadata } from 'next';
import Screen from '@/screens/Lessons';

export const metadata: Metadata = { title: "Lessons — JellyBean" };

export default function Page() {
  return <Screen />;
}
