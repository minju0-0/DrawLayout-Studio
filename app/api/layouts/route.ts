import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { z } from 'zod';
import {
  parseLayoutASTDocument,
  parseLayoutASTDocumentOrThrow,
} from '@/lib/validations/ast';
import { STARTER_TEMPLATES } from '@/lib/templates/starterTemplates';
import { listLayouts, createLayout } from '@/lib/storage/layoutStorage';
import type { FrameworkTarget, LayoutASTDocument } from '@/types/ast';

export type { LayoutSummaryDTO } from '@/lib/storage/layoutStorage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const createLayoutRequestSchema = z.object({
  document: z.unknown().optional(),
  templateId: z.string().optional(),
  targetFramework: z.string().optional(),
  title: z.string().optional(),
});

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let limit = 100;
    if (request?.nextUrl) {
      const limitParam = request.nextUrl.searchParams.get('limit');
      if (limitParam) {
        const parsed = parseInt(limitParam, 10);
        if (!isNaN(parsed) && parsed > 0 && parsed <= 500) {
          limit = parsed;
        }
      }
    }

    const items = await listLayouts(userId, limit);
    return NextResponse.json({ items });
  } catch (err) {
    console.error('Error in GET /api/layouts:', err);
    return NextResponse.json({ error: 'Failed to fetch layouts.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let body: unknown = {};
    try {
      const text = await request.text();
      if (text && text.trim().length > 0) {
        body = JSON.parse(text);
      }
    } catch {
      return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
    }

    const parsedRequest = createLayoutRequestSchema.safeParse(body);
    if (!parsedRequest.success) {
      return NextResponse.json(
        { error: 'Invalid layout creation request payload.' },
        { status: 400 }
      );
    }

    let document: LayoutASTDocument;

    if (parsedRequest.data.document) {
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
      document = parsedDocument.data;
    } else if (parsedRequest.data.templateId) {
      const template =
        STARTER_TEMPLATES.find((t) => t.id === parsedRequest.data.templateId) ??
        STARTER_TEMPLATES.find((t) => t.id === 'blank');
      document = parseLayoutASTDocumentOrThrow(
        template ? template.createDocument() : STARTER_TEMPLATES[0].createDocument()
      );
      if (parsedRequest.data.targetFramework) {
        document.metadata.targetFramework = parsedRequest.data.targetFramework as FrameworkTarget;
      }
      if (parsedRequest.data.title) {
        document.metadata.title = parsedRequest.data.title;
      }
    } else {
      const blankTemplate = STARTER_TEMPLATES.find((t) => t.id === 'blank') ?? STARTER_TEMPLATES[0];
      document = parseLayoutASTDocumentOrThrow(blankTemplate.createDocument());
      if (parsedRequest.data.targetFramework) {
        document.metadata.targetFramework = parsedRequest.data.targetFramework as FrameworkTarget;
      }
      if (parsedRequest.data.title) {
        document.metadata.title = parsedRequest.data.title;
      }
    }

    const summary = await createLayout(userId, document);

    return NextResponse.json({ item: summary, id: summary.id }, { status: 201 });
  } catch (err) {
    console.error('Error in POST /api/layouts:', err);
    return NextResponse.json({ error: 'Failed to create layout.' }, { status: 500 });
  }
}