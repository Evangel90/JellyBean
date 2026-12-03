import type { Metadata } from 'next';
import Screen from '@/screens/WalletSetup';

export const metadata: Metadata = { title: 'Get the Concordium wallet' };

export default function Page() {
  return <Screen />;
}
