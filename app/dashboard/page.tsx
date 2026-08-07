import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';
import { desc, eq } from 'drizzle-orm';
import { db, layouts } from '@/db';
import { DashboardGrid } from '@/components/dashboard/DashboardGrid';
import type { LayoutSummaryDTO } from '@/app/api/layouts/route';

export const dynamic = 'force-dynamic';

export default async function DashboardPage(): Promise<React.JSX.Element> {
  const { userId } = await auth();
  if (!userId) {
    redirect('/login');
  }

  const rows = await db
    .select({
      id: layouts.id,
      title: layouts.title,
      description: layouts.description,
      targetFramework: layouts.targetFramework,
      createdAt: layouts.createdAt,
      updatedAt: layouts.updatedAt,
    })
    .from(layouts)
    .where(eq(layouts.userId, userId))
    .orderBy(desc(layouts.updatedAt));

  const initialLayouts: LayoutSummaryDTO[] = rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    targetFramework: row.targetFramework,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));

  return <DashboardGrid initialLayouts={initialLayouts} />;
}