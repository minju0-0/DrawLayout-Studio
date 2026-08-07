import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';
import { and, eq } from 'drizzle-orm';
import { db, layouts } from '@/db';
import { StudioLayout } from '@/components/studio/StudioLayout';

export const dynamic = 'force-dynamic';

interface StudioPageProps {
  params: Promise<{ id: string }>;
}

export default async function StudioPage({ params }: StudioPageProps): Promise<React.JSX.Element> {
  const { userId } = await auth();
  if (!userId) {
    redirect('/login');
  }

  const { id } = await params;

  const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!UUID_PATTERN.test(id)) {
    redirect('/dashboard');
  }

  const [row] = await db
    .select()
    .from(layouts)
    .where(and(eq(layouts.id, id), eq(layouts.userId, userId)))
    .limit(1);

  if (!row) {
    redirect('/dashboard');
  }

  return <StudioLayout layoutId={row.id} initialDocument={row.document} />;
}