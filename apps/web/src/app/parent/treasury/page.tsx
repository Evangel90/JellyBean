import type { Metadata } from 'next';
import Screen from '@/screens/Treasury';

export const metadata: Metadata = { title: "Treasury and allowance — JellyBean" };

export default function Page() {
  return <Screen />;
}
