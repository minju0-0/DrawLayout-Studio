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
