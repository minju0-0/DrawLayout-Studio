import { describe, expect, it, afterAll, afterEach, vi } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';

const temporaryDir = await vi.hoisted(async () => {
  const { mkdtemp } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = await mkdtemp(join(tmpdir(), 'drawlayout-'));
  process.env.DRAWLAYOUT_TEST_DIR = dir;
  return dir;
});
import {
  createLayout,
  getLayout,
  updateLayout,
  deleteLayout,
  listLayouts,
} from './layoutStorage';
import { STARTER_TEMPLATES } from '@/lib/templates/starterTemplates';

// Mock DB to throw so we test the local storage fallback engine deeply
vi.mock('@/db', () => ({
  getDb: () => ({
    select: vi.fn().mockImplementation(() => {
      throw new Error('Database offline for fallback testing');
    }),
    insert: vi.fn().mockImplementation(() => {
      throw new Error('Database offline for fallback testing');
    }),
    update: vi.fn().mockImplementation(() => {
      throw new Error('Database offline for fallback testing');
    }),
    delete: vi.fn().mockImplementation(() => {
      throw new Error('Database offline for fallback testing');
    }),
  }),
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
}));

describe('lib/storage/layoutStorage local persistence engine', () => {
  afterEach(async () => {
    await fs.rm(path.join(temporaryDir, 'layouts.json'), { force: true });
  });

  afterAll(async () => {
    delete process.env.DRAWLAYOUT_TEST_DIR;
    await fs.rmdir(temporaryDir);
  });

  it('handles the exact bug sequence: Create A -> Delete A -> Create B -> List', async () => {
    const userId = 'user_sync_test';
    const docA = STARTER_TEMPLATES[0].createDocument();
    docA.metadata.title = 'Layout A';

    // 1. Create Layout A
    const layoutA = await createLayout(userId, docA);
    expect(layoutA.title).toBe('Layout A');

    // Verify A exists in list
    let list = await listLayouts(userId);
    expect(list.some((l) => l.id === layoutA.id)).toBe(true);

    // 2. Delete Layout A
    const deleted = await deleteLayout(layoutA.id, userId);
    expect(deleted).toBe(true);

    // 3. Create Layout B
    const docB = STARTER_TEMPLATES[1].createDocument();
    docB.metadata.title = 'Layout B';
    const layoutB = await createLayout(userId, docB);
    expect(layoutB.title).toBe('Layout B');

    // 4. List layouts: ONLY Layout B should exist, Layout A must never resurrect
    list = await listLayouts(userId);
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe(layoutB.id);
    expect(list[0].title).toBe('Layout B');
    expect(list.some((l) => l.id === layoutA.id)).toBe(false);

    // 5. Querying deleted A directly returns null
    const fetchA = await getLayout(layoutA.id, userId);
    expect(fetchA).toBeNull();
  });

  it('preserves concurrent mutations without race conditions or lost writes', async () => {
    const userId = 'user_concurrent_test';

    // Spawn 10 parallel create operations
    const promises = Array.from({ length: 10 }).map((_, i) => {
      const doc = STARTER_TEMPLATES[0].createDocument();
      doc.metadata.title = `Concurrent Layout ${i}`;
      return createLayout(userId, doc);
    });

    const createdList = await Promise.all(promises);
    expect(createdList).toHaveLength(10);

    const list = await listLayouts(userId);
    expect(list).toHaveLength(10);

    // Delete 5 in parallel while updating 5 in parallel
    const deleteOps = createdList.slice(0, 5).map((l) => deleteLayout(l.id, userId));
    const updateOps = createdList.slice(5).map((l) => {
      const updatedDoc = STARTER_TEMPLATES[0].createDocument();
      updatedDoc.metadata.title = `Updated ${l.title}`;
      return updateLayout(l.id, userId, updatedDoc);
    });

    await Promise.all([...deleteOps, ...updateOps]);

    const finalList = await listLayouts(userId);
    expect(finalList).toHaveLength(5);
    finalList.forEach((item) => {
      expect(item.title).toContain('Updated');
    });
  });

  it('enforces user isolation in local fallback mode', async () => {
    const user1 = 'user_1';
    const user2 = 'user_2';

    const doc1 = STARTER_TEMPLATES[0].createDocument();
    doc1.metadata.title = 'User 1 Blueprint';
    const l1 = await createLayout(user1, doc1);

    const doc2 = STARTER_TEMPLATES[1].createDocument();
    doc2.metadata.title = 'User 2 Blueprint';
    const l2 = await createLayout(user2, doc2);

    // User 1 sees only user 1 layouts
    const list1 = await listLayouts(user1);
    expect(list1).toHaveLength(1);
    expect(list1[0].id).toBe(l1.id);

    // User 2 sees only user 2 layouts
    const list2 = await listLayouts(user2);
    expect(list2).toHaveLength(1);
    expect(list2[0].id).toBe(l2.id);

    // User 2 cannot delete User 1 layout
    const deleted = await deleteLayout(l1.id, user2);
    expect(deleted).toBe(false);

    // User 1 layout is still intact
    const getL1 = await getLayout(l1.id, user1);
    expect(getL1).not.toBeNull();
  });
});
