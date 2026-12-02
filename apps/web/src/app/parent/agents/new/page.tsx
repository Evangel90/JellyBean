import type { Metadata } from 'next';
import Screen from '@/screens/CreateAgent';

export const metadata: Metadata = { title: "Create an agent" };

export default function Page() {
  return <Screen />;
}
