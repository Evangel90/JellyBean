import type { Metadata } from 'next';
import Screen from '@/screens/ChildGoals';

export const metadata: Metadata = { title: "Maya’s goals" };

export default function Page() {
  return <Screen />;
}
