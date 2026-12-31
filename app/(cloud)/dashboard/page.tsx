import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';
import { DashboardGrid } from '@/components/dashboard/DashboardGrid';
import { listLayouts } from '@/lib/storage/layoutStorage';

export const dynamic = 'force-dynamic';

export default async function DashboardPage(): Promise<React.JSX.Element> {
  const { userId } = await auth();
  if (!userId) {
    redirect('/login');
  }

  const initialLayouts = await listLayouts(userId);

  return <DashboardGrid initialLayouts={initialLayouts} />;
}