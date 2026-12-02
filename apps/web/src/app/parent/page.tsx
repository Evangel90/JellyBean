import type { Metadata } from 'next';
import Screen from '@/screens/FamilyHome';

export const metadata: Metadata = { title: "Family home" };

export default function Page() {
  return <Screen />;
}
