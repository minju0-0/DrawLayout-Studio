import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, layouts } from '@/db';
import { parseLayoutASTDocument } from '@/lib/validations/ast';
import type { LayoutASTDocument } from '@/types/ast';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const uuidSchema = z.string().uuid();

const updateLayoutRequestSchema = z.object({
  document: z.unknown(),
});

export interface LayoutDetailDTO {
  id: string;
  title: string;
  description: string | null;
  targetFramework: string;
  document: LayoutASTDocument;
  createdAt: string;
  updatedAt: string;
}

interface RouteParams {
  params: Promise<{ id: string }>;
}

async function resolveOwnedLayoutId(
  rawId: string,
  userId: string
): Promise<{ id: string } | null> {
  const parsedId = uuidSchema.safeParse(rawId);
  if (!parsedId.success) return null;
  const [row] = await db
    .select({ id: layouts.id })
    .from(layouts)
    .where(and(eq(layouts.id, parsedId.data), eq(layouts.userId, userId)))
    .limit(1);
  return row ?? null;
}

export async function GET(_request: NextRequest, { params }: RouteParams): Promise<NextResponse> {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json({ error: 'Invalid layout id.' }, { status: 400 });
  }

  const [row] = await db
    .select()
    .from(layouts)
    .where(and(eq(layouts.id, parsedId.data), eq(layouts.userId, userId)))
    .limit(1);

  if (!row) {
    return NextResponse.json({ error: 'Layout not found.' }, { status: 404 });
  }

  const detail: LayoutDetailDTO = {
    id: row.id,
    title: row.title,
    description: row.description,
    targetFramework: row.targetFramework,
    document: row.document,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };

  return NextResponse.json({ item: detail });
}

export async function PATCH(request: NextRequest, { params }: RouteParams): Promise<NextResponse> {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const owned = await resolveOwnedLayoutId(id, userId);
  if (!owned) {
    return NextResponse.json({ error: 'Layout not found.' }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }

  const parsedRequest = updateLayoutRequestSchema.safeParse(body);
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
    .update(layouts)
    .set({
      title: document.metadata.title,
      description: document.metadata.description ?? null,
      targetFramework: document.metadata.targetFramework,
      document,
      updatedAt: new Date(),
    })
    .where(and(eq(layouts.id, owned.id), eq(layouts.userId, userId)))
    .returning({
      id: layouts.id,
      title: layouts.title,
      description: layouts.description,
      targetFramework: layouts.targetFramework,
      createdAt: layouts.createdAt,
      updatedAt: layouts.updatedAt,
    });

  if (!row) {
    return NextResponse.json({ error: 'Failed to update layout.' }, { status: 500 });
  }

  return NextResponse.json({
    item: {
      id: row.id,
      title: row.title,
      description: row.description,
      targetFramework: row.targetFramework,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    },
  });
}

export async function DELETE(_request: NextRequest, { params }: RouteParams): Promise<NextResponse> {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const owned = await resolveOwnedLayoutId(id, userId);
  if (!owned) {
    return NextResponse.json({ error: 'Layout not found.' }, { status: 404 });
  }

  await db.delete(layouts).where(and(eq(layouts.id, owned.id), eq(layouts.userId, userId)));

  return NextResponse.json({ success: true });
}