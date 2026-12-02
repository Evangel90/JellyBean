import type { Metadata } from 'next';
import Screen from '@/screens/LessonPlayer';

export const metadata: Metadata = { title: 'Lessons' };

type Query = { agent?: string | string[]; lesson?: string | string[] };

export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const { agent, lesson } = await searchParams;
  const tokenId = typeof agent === 'string' && /^\d{1,12}$/.test(agent) ? agent : '1628';
  const lessonId = typeof lesson === 'string' && /^[a-z0-9-]{1,32}$/.test(lesson) ? lesson : undefined;
  return <Screen tokenId={tokenId} lessonId={lessonId} />;
}
