import type { Metadata } from 'next';
import Screen from '@/screens/ChildHome';

export const metadata: Metadata = { title: "Maya’s home" };

export default function Page() {
  return <Screen />;
}
