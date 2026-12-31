import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET, PATCH, DELETE } from './route';
import { auth } from '@clerk/nextjs/server';
import { getDb } from '@/db';

vi.mock('@clerk/nextjs/server', () => ({
  auth: vi.fn(),
}));

vi.mock('@/db', () => {
  const db = {
    select: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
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

describe('/api/layouts/[id] route handlers', () => {
  const validUUID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';
  const getParams = () => ({ params: Promise.resolve({ id: validUUID }) });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('GET /api/layouts/[id]', () => {
    it('returns 401 if unauthenticated', async () => {
      vi.mocked(auth).mockResolvedValue({ userId: null } as any);
      const req = new NextRequest(`http://localhost:3000/api/layouts/${validUUID}`);
      const res = await GET(req, getParams());
      expect(res.status).toBe(401);
    });

    it('returns 400 for invalid UUID param', async () => {
      vi.mocked(auth).mockResolvedValue({ userId: 'user_123' } as any);
      const req = new NextRequest('http://localhost:3000/api/layouts/invalid-uuid');
      const res = await GET(req, { params: Promise.resolve({ id: 'invalid-uuid' }) });
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.error).toBe('Invalid layout id.');
    });

    it('returns 404 if layout not found or owned by another user', async () => {
      vi.mocked(auth).mockResolvedValue({ userId: 'user_123' } as any);
      const selectChain = {
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue([]),
      };
      vi.mocked(db.select).mockReturnValue(selectChain as any);

      const req = new NextRequest(`http://localhost:3000/api/layouts/${validUUID}`);
      const res = await GET(req, getParams());
      expect(res.status).toBe(404);
      const json = await res.json();
      expect(json.error).toBe('Layout not found.');
    });

    it('returns 200 with layout detail when found', async () => {
      vi.mocked(auth).mockResolvedValue({ userId: 'user_123' } as any);
      const mockRow = {
        id: validUUID,
        title: 'Detail Layout',
        description: 'Detail Description',
        targetFramework: 'react-tailwind',
        document: { version: '1.0.0' },
        createdAt: new Date('2026-01-01T00:00:00Z'),
        updatedAt: new Date('2026-01-01T00:00:00Z'),
      };
      const selectChain = {
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue([mockRow]),
      };
      vi.mocked(db.select).mockReturnValue(selectChain as any);

      const req = new NextRequest(`http://localhost:3000/api/layouts/${validUUID}`);
      const res = await GET(req, getParams());
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.item.id).toBe(validUUID);
      expect(json.item.title).toBe('Detail Layout');
    });
  });

  describe('PATCH /api/layouts/[id]', () => {
    it('returns 401 if unauthenticated', async () => {
      vi.mocked(auth).mockResolvedValue({ userId: null } as any);
      const req = new NextRequest(`http://localhost:3000/api/layouts/${validUUID}`, {
        method: 'PATCH',
        body: JSON.stringify({}),
      });
      const res = await PATCH(req, getParams());
      expect(res.status).toBe(401);
    });

    it('returns 404 when updating a non-existent or unowned layout', async () => {
      vi.mocked(auth).mockResolvedValue({ userId: 'user_123' } as any);
      const now = new Date().toISOString();
      const validDoc = {
        version: '1.0.0',
        metadata: {
          title: 'Updated Layout',
          targetFramework: 'react-tailwind',
          createdAt: now,
          updatedAt: now,
        },
        tokens: [],
        components: [],
        root: { id: 'r', type: 'container', name: 'R', layoutProps: { display: 'block' } },
      };

      const updateChain = {
        set: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        returning: vi.fn().mockResolvedValue([]),
      };
      vi.mocked(db.update).mockReturnValue(updateChain as any);

      const req = new NextRequest(`http://localhost:3000/api/layouts/${validUUID}`, {
        method: 'PATCH',
        body: JSON.stringify({ document: validDoc }),
      });

      const res = await PATCH(req, getParams());
      expect(res.status).toBe(404);
      const json = await res.json();
      expect(json.error).toBe('Layout not found.');
    });

    it('returns 200 on successful update', async () => {
      vi.mocked(auth).mockResolvedValue({ userId: 'user_123' } as any);
      const now = new Date().toISOString();
      const validDoc = {
        version: '1.0.0',
        metadata: {
          title: 'Updated Layout',
          targetFramework: 'react-tailwind',
          createdAt: now,
          updatedAt: now,
        },
        tokens: [],
        components: [],
        root: { id: 'r', type: 'container', name: 'R', layoutProps: { display: 'block' } },
      };

      const updatedRow = {
        id: validUUID,
        title: 'Updated Layout',
        description: null,
        targetFramework: 'react-tailwind',
        createdAt: new Date('2026-01-01T00:00:00Z'),
        updatedAt: new Date('2026-01-02T00:00:00Z'),
      };

      const updateChain = {
        set: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        returning: vi.fn().mockResolvedValue([updatedRow]),
      };
      vi.mocked(db.update).mockReturnValue(updateChain as any);

      const req = new NextRequest(`http://localhost:3000/api/layouts/${validUUID}`, {
        method: 'PATCH',
        body: JSON.stringify({ document: validDoc }),
      });

      const res = await PATCH(req, getParams());
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.item.title).toBe('Updated Layout');
    });
  });

  describe('DELETE /api/layouts/[id]', () => {
    it('returns 401 if unauthenticated', async () => {
      vi.mocked(auth).mockResolvedValue({ userId: null } as any);
      const req = new NextRequest(`http://localhost:3000/api/layouts/${validUUID}`, { method: 'DELETE' });
      const res = await DELETE(req, getParams());
      expect(res.status).toBe(401);
    });

    it('returns 404 when deleting non-existent or unowned layout', async () => {
      vi.mocked(auth).mockResolvedValue({ userId: 'user_123' } as any);
      const deleteChain = {
        where: vi.fn().mockReturnThis(),
        returning: vi.fn().mockResolvedValue([]),
      };
      vi.mocked(db.delete).mockReturnValue(deleteChain as any);

      const req = new NextRequest(`http://localhost:3000/api/layouts/${validUUID}`, { method: 'DELETE' });
      const res = await DELETE(req, getParams());
      expect(res.status).toBe(404);
      const json = await res.json();
      expect(json.error).toBe('Layout not found.');
    });

    it('returns 200 on successful deletion', async () => {
      vi.mocked(auth).mockResolvedValue({ userId: 'user_123' } as any);
      const deleteChain = {
        where: vi.fn().mockReturnThis(),
        returning: vi.fn().mockResolvedValue([{ id: validUUID }]),
      };
      vi.mocked(db.delete).mockReturnValue(deleteChain as any);

      const req = new NextRequest(`http://localhost:3000/api/layouts/${validUUID}`, { method: 'DELETE' });
      const res = await DELETE(req, getParams());
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
    });
  });
});
