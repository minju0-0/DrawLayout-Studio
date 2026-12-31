import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET, POST } from './route';
import { auth } from '@clerk/nextjs/server';
import { getDb } from '@/db';
import { STARTER_TEMPLATES } from '@/lib/templates/starterTemplates';
import { parseLayoutASTDocumentOrThrow } from '@/lib/validations/ast';

vi.mock('@clerk/nextjs/server', () => ({
  auth: vi.fn(),
}));

vi.mock('@/db', () => {
  const db = {
    select: vi.fn(),
    insert: vi.fn(),
  };
  return {
    getDb: () => db,
    layouts: {
      id: 'id',
      userId: 'user_id',
      title: 'title',
      description: 'description',
      targetFramework: 'target_framework',
      document: 'document',
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    },
  };
});

const db = getDb();

describe('/api/layouts route handlers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('GET /api/layouts', () => {
    it('returns 401 if user is unauthenticated', async () => {
      vi.mocked(auth).mockResolvedValue({ userId: null } as any);
      const req = new NextRequest('http://localhost:3000/api/layouts');
      const res = await GET(req);
      expect(res.status).toBe(401);
      const data = await res.json();
      expect(data).toEqual({ error: 'Unauthorized' });
    });

    it('returns 200 with layout summaries when authenticated', async () => {
      vi.mocked(auth).mockResolvedValue({ userId: 'user_123' } as any);

      const mockRows = [
        {
          id: '11111111-1111-1111-1111-111111111111',
          title: 'My Layout',
          description: 'A layout description',
          targetFramework: 'react-tailwind',
          createdAt: new Date('2026-01-01T00:00:00Z'),
          updatedAt: new Date('2026-01-02T00:00:00Z'),
        },
      ];

      const selectChain = {
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        orderBy: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue(mockRows),
      };
      vi.mocked(db.select).mockReturnValue(selectChain as any);

      const req = new NextRequest('http://localhost:3000/api/layouts');
      const res = await GET(req);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.items).toHaveLength(1);
      expect(json.items[0].title).toBe('My Layout');
      expect(json.items[0].createdAt).toBe('2026-01-01T00:00:00.000Z');
    });

    it('returns 200 with fallback layouts when database query throws', async () => {
      vi.mocked(auth).mockResolvedValue({ userId: 'user_123' } as any);
      vi.mocked(db.select).mockImplementation(() => {
        throw new Error('DB connection lost');
      });

      const req = new NextRequest('http://localhost:3000/api/layouts');
      const res = await GET(req);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.items).toBeDefined();
      expect(Array.isArray(json.items)).toBe(true);
    });

    it('returns 500 when database query throws in production environment', async () => {
      vi.mocked(auth).mockResolvedValue({ userId: 'user_123' } as any);
      vi.mocked(db.select).mockImplementation(() => {
        throw new Error('DB connection lost');
      });

      vi.stubEnv('NODE_ENV', 'production');

      const req = new NextRequest('http://localhost:3000/api/layouts');
      const res = await GET(req);
      
      vi.unstubAllEnvs();

      expect(res.status).toBe(500);
      const json = await res.json();
      expect(json.error).toBe('Failed to fetch layouts.');
    });
  });

  describe('POST /api/layouts', () => {
    it('returns 401 if user is unauthenticated', async () => {
      vi.mocked(auth).mockResolvedValue({ userId: null } as any);
      const req = new NextRequest('http://localhost:3000/api/layouts', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      const res = await POST(req);
      expect(res.status).toBe(401);
    });

    it('returns 400 on malformed JSON body', async () => {
      vi.mocked(auth).mockResolvedValue({ userId: 'user_123' } as any);
      const req = new NextRequest('http://localhost:3000/api/layouts', {
        method: 'POST',
        body: 'invalid-json',
      });
      const res = await POST(req);
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.error).toBe('Request body must be valid JSON.');
    });

    it('returns 422 when document fails schema validation', async () => {
      vi.mocked(auth).mockResolvedValue({ userId: 'user_123' } as any);
      const req = new NextRequest('http://localhost:3000/api/layouts', {
        method: 'POST',
        body: JSON.stringify({ document: { invalid: 'doc' } }),
      });
      const res = await POST(req);
      expect(res.status).toBe(422);
      const json = await res.json();
      expect(json.error).toContain('AST document failed schema validation');
    });

    it('returns 201 on valid layout creation', async () => {
      vi.mocked(auth).mockResolvedValue({ userId: 'user_123' } as any);
      const now = new Date().toISOString();
      const validDoc = {
        version: '1.0.0',
        metadata: {
          title: 'New Layout',
          targetFramework: 'react-tailwind',
          createdAt: now,
          updatedAt: now,
        },
        tokens: [],
        components: [],
        root: {
          id: 'root-1',
          type: 'container',
          name: 'Root',
          layoutProps: { display: 'flex', direction: 'row' },
        },
      };

      const insertedRow = {
        id: '22222222-2222-2222-2222-222222222222',
        title: 'New Layout',
        description: null,
        targetFramework: 'react-tailwind',
        createdAt: new Date('2026-01-01T00:00:00Z'),
        updatedAt: new Date('2026-01-01T00:00:00Z'),
      };

      const insertChain = {
        values: vi.fn().mockReturnThis(),
        returning: vi.fn().mockResolvedValue([insertedRow]),
      };
      vi.mocked(db.insert).mockReturnValue(insertChain as any);

      const req = new NextRequest('http://localhost:3000/api/layouts', {
        method: 'POST',
        body: JSON.stringify({ document: validDoc }),
      });

      const res = await POST(req);
      expect(res.status).toBe(201);
      const json = await res.json();
      expect(json.item.id).toBe('22222222-2222-2222-2222-222222222222');
      expect(json.item.title).toBe('New Layout');
      expect(json.id).toBe('22222222-2222-2222-2222-222222222222');
    });

    it('returns 201 when creating layout from templateId', async () => {
      vi.mocked(auth).mockResolvedValue({ userId: 'user_123' } as any);
      const insertedRow = {
        id: '33333333-3333-3333-3333-333333333333',
        title: 'SaaS Landing Page',
        description: null,
        targetFramework: 'react-tailwind',
        createdAt: new Date('2026-01-01T00:00:00Z'),
        updatedAt: new Date('2026-01-01T00:00:00Z'),
      };

      const insertChain = {
        values: vi.fn().mockReturnThis(),
        returning: vi.fn().mockResolvedValue([insertedRow]),
      };
      vi.mocked(db.insert).mockReturnValue(insertChain as any);

      const req = new NextRequest('http://localhost:3000/api/layouts', {
        method: 'POST',
        body: JSON.stringify({ templateId: 'saas-hero' }),
      });

      const res = await POST(req);
      expect(res.status).toBe(201);
      const json = await res.json();
      expect(json.item.id).toBe('33333333-3333-3333-3333-333333333333');
      expect(json.id).toBe('33333333-3333-3333-3333-333333333333');
    });

    it('verifies that every starter template generates a valid AST document', () => {
      STARTER_TEMPLATES.forEach((tmpl) => {
        expect(() => {
          parseLayoutASTDocumentOrThrow(tmpl.createDocument());
        }).not.toThrow();
      });
    });

    it('returns 500 when database insert throws in production environment', async () => {
      vi.mocked(auth).mockResolvedValue({ userId: 'user_123' } as any);
      vi.mocked(db.insert).mockImplementation(() => {
        throw new Error('DB connection lost');
      });

      vi.stubEnv('NODE_ENV', 'production');

      const req = new NextRequest('http://localhost:3000/api/layouts', {
        method: 'POST',
        body: JSON.stringify({ templateId: 'saas-hero' }),
      });
      const res = await POST(req);
      
      vi.unstubAllEnvs();

      expect(res.status).toBe(500);
      const json = await res.json();
      expect(json.error).toBe('Failed to create layout.');
    });
  });
});
