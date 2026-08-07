import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, layouts } from '@/db';
import { parseLayoutASTDocument } from '@/lib/validations/ast';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const createLayoutRequestSchema = z.object({
  document: z.unknown(),
});

export interface LayoutSummaryDTO {
  id: string;
  title: string;
  description: string | null;
  targetFramework: string;
  createdAt: string;
  updatedAt: string;
}

export async function GET(): Promise<NextResponse> {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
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

  const items: LayoutSummaryDTO[] = rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    targetFramework: row.targetFramework,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));

  return NextResponse.json({ items });
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }

  const parsedRequest = createLayoutRequestSchema.safeParse(body);
  if (!parsedRequest.success) {
    return NextResponse.json(
      { error: 'Request body must be { document: LayoutASTDocument }.' },
      { status: 400 }
    );
  }

  const parsedDocument = parseLayoutASTDocument(parsedRequest.data.document);
  if (!parsedDocument.success) {
    const detail =
      'issues' in parsedDocument
        ? parsedDocument.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
        : parsedDocument.structuralIssues.map((i) => `${i.path}: ${i.message}`).join('; ');
    return NextResponse.json(
      { error: `${parsedDocument.error} ${detail}`.trim() },
      { status: 422 }
    );
  }

  const document = parsedDocument.data;

  const [row] = await db
    .insert(layouts)
    .values({
      userId,
      title: document.metadata.title,
      description: document.metadata.description ?? null,
      targetFramework: document.metadata.targetFramework,
      document,
    })
    .returning({
      id: layouts.id,
      title: layouts.title,
      description: layouts.description,
      targetFramework: layouts.targetFramework,
      createdAt: layouts.createdAt,
      updatedAt: layouts.updatedAt,
    });

  if (!row) {
    return NextResponse.json({ error: 'Failed to create layout.' }, { status: 500 });
  }

  const summary: LayoutSummaryDTO = {
    id: row.id,
    title: row.title,
    description: row.description,
    targetFramework: row.targetFramework,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };

  return NextResponse.json({ item: summary }, { status: 201 });
}