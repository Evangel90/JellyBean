import type { Metadata } from 'next';
import Screen from '@/screens/ShopManager';

export const metadata: Metadata = { title: "Family shop" };

export default function Page() {
  return <Screen />;
}
