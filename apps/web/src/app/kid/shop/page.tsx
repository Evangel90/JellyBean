import type { Metadata } from 'next';
import Screen from '@/screens/ChildShop';

export const metadata: Metadata = { title: "Maya’s shop" };

export default function Page() {
  return <Screen />;
}
