import type { Metadata } from 'next';
import Screen from '@/screens/Landing';

export const metadata: Metadata = { title: { absolute: "JellyBean — money agents for kids, with a grown-up behind every one" } };

export default function Page() {
  return <Screen />;
}
