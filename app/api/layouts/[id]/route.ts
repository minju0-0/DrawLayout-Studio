import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { z } from 'zod';
import { parseLayoutASTDocument } from '@/lib/validations/ast';
import { getLayout, updateLayout, deleteLayout } from '@/lib/storage/layoutStorage';

export type { LayoutDetailDTO } from '@/lib/storage/layoutStorage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const uuidSchema = z.string().uuid();

const updateLayoutRequestSchema = z.object({
  document: z.unknown(),
});

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, { params }: RouteParams): Promise<NextResponse> {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json({ error: 'Invalid layout id.' }, { status: 400 });
    }

    const detail = await getLayout(parsedId.data, userId);
    if (!detail) {
      return NextResponse.json({ error: 'Layout not found.' }, { status: 404 });
    }

    return NextResponse.json({ item: detail });
  } catch (err) {
    console.error('Error in GET /api/layouts/[id]:', err);
    return NextResponse.json({ error: 'Failed to fetch layout.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: RouteParams): Promise<NextResponse> {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json({ error: 'Invalid layout id.' }, { status: 400 });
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

    const updated = await updateLayout(parsedId.data, userId, parsedDocument.data);
    if (!updated) {
      return NextResponse.json({ error: 'Layout not found.' }, { status: 404 });
    }

    return NextResponse.json({
      item: updated,
    });
  } catch (err) {
    console.error('Error in PATCH /api/layouts/[id]:', err);
    return NextResponse.json({ error: 'Failed to update layout.' }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteParams): Promise<NextResponse> {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json({ error: 'Invalid layout id.' }, { status: 400 });
    }

    const success = await deleteLayout(parsedId.data, userId);
    if (!success) {
      return NextResponse.json({ error: 'Layout not found.' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Error in DELETE /api/layouts/[id]:', err);
    return NextResponse.json({ error: 'Failed to delete layout.' }, { status: 500 });
  }
}