import type { Metadata } from 'next';
import Screen from '@/screens/ChildChat';

export const metadata: Metadata = { title: "Chat with Bean" };

export default function Page() {
  return <Screen />;
}
