import type { Metadata } from 'next';
import Screen from '@/screens/States';

export const metadata: Metadata = { title: "JellyBean shared states" };

export default function Page() {
  return <Screen />;
}
