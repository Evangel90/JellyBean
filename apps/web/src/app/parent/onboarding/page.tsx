import type { Metadata } from 'next';
import Screen from '@/screens/Onboarding';

export const metadata: Metadata = { title: "Onboarding — prove you are over 18" };

export default function Page() {
  return <Screen />;
}
