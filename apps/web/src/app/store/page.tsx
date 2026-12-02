import type { Metadata } from 'next';
import Screen from '@/screens/Storefront';

export const metadata: Metadata = { title: "Kite &amp; Pebble — independent toys and books" };

export default function Page() {
  return <Screen />;
}
