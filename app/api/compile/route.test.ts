import { MAX_BODY_BYTES } from '@/lib/validations/request';
import { MAX_AST_DEPTH, MAX_AST_NODES } from '@/lib/validations/budget';
import { COMPILER_FIXTURES } from '@/lib/compiler/fixtures';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { POST, GET } from './route';
import { auth } from '@clerk/nextjs/server';
import { clearCompileCache } from '@/lib/compiler/cache';

vi.mock('@clerk/nextjs/server', () => ({
  auth: vi.fn(),
}));

describe('/api/compile route handler', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearCompileCache();
    vi.stubEnv('GEMINI_API_KEY', '');
  });

  it('returns 405 on GET', async () => {
    const res = await GET();
    expect(res.status).toBe(405);
  });

  it('returns 401 when unauthenticated on POST', async () => {
    vi.mocked(auth).mockResolvedValue({ userId: null } as any);
    const req = new NextRequest('http://localhost:3000/api/compile', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it('returns 400 when body is invalid JSON', async () => {
    vi.mocked(auth).mockResolvedValue({ userId: 'user_123' } as any);
    const req = new NextRequest('http://localhost:3000/api/compile', {
      method: 'POST',
      body: 'not-json',
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('returns 422 when document fails AST validation', async () => {
    vi.mocked(auth).mockResolvedValue({ userId: 'user_123' } as any);
    const req = new NextRequest('http://localhost:3000/api/compile', {
      method: 'POST',
      body: JSON.stringify({ document: { bad: 'data' } }),
    });
    const res = await POST(req);
    expect(res.status).toBe(422);
  });

  it('streams fallback compilation when GEMINI_API_KEY is not configured', async () => {
    vi.mocked(auth).mockResolvedValue({ userId: 'user_123' } as any);
    const now = new Date().toISOString();
    const doc = {
      version: '1.0.0',
      metadata: {
        title: 'Compile Showcase',
        targetFramework: 'html-css',
        createdAt: now,
        updatedAt: now,
      },
      tokens: [],
      components: [],
      root: {
        id: 'r1',
        type: 'container',
        name: 'RootBox',
        layoutProps: { display: 'flex', direction: 'column' },
        children: [
          {
            id: 'btn1',
            type: 'button',
            name: 'SubmitBtn',
            layoutProps: { display: 'block' },
            textContent: 'Submit',
          },
        ],
      },
    };

    const req = new NextRequest('http://localhost:3000/api/compile', {
      method: 'POST',
      body: JSON.stringify({ document: doc, target: 'html-css' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('text/event-stream');

    const reader = res.body?.getReader();
    expect(reader).toBeDefined();

    let fullText = '';
    const decoder = new TextDecoder();
    while (true) {
      const { done, value } = await reader!.read();
      if (done) break;
      fullText += decoder.decode(value);
    }

    expect(fullText).toContain('event: warning');
    expect(fullText).toContain('event: done');
    expect(fullText).toContain('"source":"fallback"');
    expect(fullText).toContain('submit-btn');
  });
});

describe('Compilation budgets', () => {
  function send(body: string, headers?: HeadersInit) {
    vi.mocked(auth).mockResolvedValue({ userId: 'budget-test' } as Awaited<ReturnType<typeof auth>>);
    return POST(new NextRequest('http://localhost/api/compile', { method: 'POST', headers, body }));
  }

  it('rejects an oversized declared length', async () => {
    expect((await send('{}', { 'Content-Length': String(MAX_BODY_BYTES + 1) })).status).toBe(413);
  });

  it('counts actual UTF-8 bytes even with a misleading length', async () => {
    const body = JSON.stringify({ document: 'é'.repeat(MAX_BODY_BYTES / 2) });
    expect((await send(body, { 'Content-Length': '20' })).status).toBe(413);
  });

  it('rejects wide documents before schema validation', async () => {
    const document = structuredClone(COMPILER_FIXTURES[0].document);
    document.root.children = Array.from({ length: MAX_AST_NODES }, (_, n) => ({
      ...document.root.children![0], id: String(n),
    }));
    const response = await send(JSON.stringify({ document }));
    expect(response.status).toBe(422);
    expect((await response.json()).error).toMatch(/node count/);
  });

  it('checks deep component trees too', async () => {
    const document = structuredClone(COMPILER_FIXTURES[6].document);
    for (let i = 0; i <= MAX_AST_DEPTH; i++) {
      const root = document.components[0].root;
      document.components[0].root = { ...root, id: String(i), children: [root] };
    }
    const response = await send(JSON.stringify({ document }));
    expect(response.status).toBe(422);
    expect((await response.json()).error).toMatch(/depth/);
  });
});
