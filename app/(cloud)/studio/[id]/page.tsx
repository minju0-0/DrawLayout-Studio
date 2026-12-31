import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';
import { StudioLayout } from '@/components/studio/StudioLayout';
import { getLayout } from '@/lib/storage/layoutStorage';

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

  const layout = await getLayout(id, userId);

  if (!layout) {
    redirect('/dashboard');
  }

  return <StudioLayout key={layout.id} layoutId={layout.id} initialDocument={layout.document} />;
}