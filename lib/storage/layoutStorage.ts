// lib/storage/layoutStorage.ts
import fs from 'node:fs/promises';
import path from 'node:path';
import { desc, eq, and } from 'drizzle-orm';
import { getDb, layouts } from '@/db';
import type { LayoutASTDocument } from '@/types/ast';
import { STARTER_TEMPLATES } from '@/lib/templates/starterTemplates';

export interface LayoutSummaryDTO {
  id: string;
  title: string;
  description: string | null;
  targetFramework: string;
  createdAt: string;
  updatedAt: string;
}

export interface LayoutDetailDTO {
  id: string;
  title: string;
  description: string | null;
  targetFramework: string;
  document: LayoutASTDocument;
  createdAt: string;
  updatedAt: string;
}

interface StoredLayoutRecord {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  targetFramework: string;
  document: LayoutASTDocument;
  createdAt: string;
  updatedAt: string;
}

const DATA_DIR = process.env.NODE_ENV === 'test' && process.env.DRAWLAYOUT_TEST_DIR
  ? process.env.DRAWLAYOUT_TEST_DIR
  : path.join(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'layouts.json');

let localStoreMutex = Promise.resolve();

export async function withLocalStoreLock<T>(fn: () => Promise<T>): Promise<T> {
  const nextLock = localStoreMutex.then(async () => {
    return await fn();
  });
  localStoreMutex = nextLock.then(
    () => {},
    () => {}
  );
  return nextLock;
}

async function readLocalStore(): Promise<StoredLayoutRecord[]> {
  try {
    const data = await fs.readFile(DATA_FILE, 'utf-8');
    return JSON.parse(data) as StoredLayoutRecord[];
  } catch {
    return [];
  }
}

async function writeLocalStore(records: StoredLayoutRecord[]): Promise<void> {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tempFile = path.join(DATA_DIR, `layouts.json.tmp.${crypto.randomUUID()}`);
    await fs.writeFile(tempFile, JSON.stringify(records, null, 2), 'utf-8');
    await fs.rename(tempFile, DATA_FILE);
  } catch (err) {
    console.error('Failed to write local layout store:', err);
    throw err;
  }
}

export async function listLayouts(userId: string, limit = 100): Promise<LayoutSummaryDTO[]> {
  try {
    const rows = await getDb()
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
      .orderBy(desc(layouts.updatedAt))
      .limit(limit);

    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      description: row.description,
      targetFramework: row.targetFramework,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    }));
  } catch (err) {
    if (process.env.NODE_ENV === 'production') throw err;
    console.warn(
      '[LayoutStorage] Remote database query failed, using local resilient storage fallback:',
      err instanceof Error ? err.message : err
    );

    return await withLocalStoreLock(async () => {
      const records = await readLocalStore();
      const userRecords = records.filter((r) => r.userId === userId);

      return userRecords
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        .slice(0, limit)
        .map((r) => ({
          id: r.id,
          title: r.title,
          description: r.description,
          targetFramework: r.targetFramework,
          createdAt: r.createdAt,
          updatedAt: r.updatedAt,
        }));
    });
  }
}

export async function getLayout(id: string, userId: string): Promise<LayoutDetailDTO | null> {
  try {
    const [row] = await getDb()
      .select()
      .from(layouts)
      .where(and(eq(layouts.id, id), eq(layouts.userId, userId)))
      .limit(1);

    if (row) {
      return {
        id: row.id,
        title: row.title,
        description: row.description,
        targetFramework: row.targetFramework,
        document: row.document,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      };
    }
  } catch (err) {
    if (process.env.NODE_ENV === 'production') throw err;
    console.warn(
      '[LayoutStorage] Remote database query failed, using local storage fallback:',
      err instanceof Error ? err.message : err
    );
  }

  return await withLocalStoreLock(async () => {
    const records = await readLocalStore();
    const record = records.find((r) => r.id === id && r.userId === userId);
    if (!record) return null;
    return {
      id: record.id,
      title: record.title,
      description: record.description,
      targetFramework: record.targetFramework,
      document: record.document,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  });
}

export async function createLayout(
  userId: string,
  document: LayoutASTDocument
): Promise<LayoutSummaryDTO> {
  const newId = crypto.randomUUID();
  const now = new Date();

  try {
    const [row] = await getDb()
      .insert(layouts)
      .values({
        id: newId,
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

    if (row) {
      return {
        id: row.id,
        title: row.title,
        description: row.description,
        targetFramework: row.targetFramework,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      };
    }
  } catch (err) {
    if (process.env.NODE_ENV === 'production') throw err;
    console.warn(
      '[LayoutStorage] Remote database insert failed, saving to local fallback storage:',
      err instanceof Error ? err.message : err
    );
  }

  return await withLocalStoreLock(async () => {
    const record: StoredLayoutRecord = {
      id: newId,
      userId,
      title: document.metadata.title,
      description: document.metadata.description ?? null,
      targetFramework: document.metadata.targetFramework,
      document,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    const records = await readLocalStore();
    await writeLocalStore([...records.filter((r) => r.id !== newId), record]);

    return {
      id: record.id,
      title: record.title,
      description: record.description,
      targetFramework: record.targetFramework,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  });
}

export async function updateLayout(
  id: string,
  userId: string,
  document: LayoutASTDocument
): Promise<LayoutDetailDTO | null> {
  const now = new Date();

  try {
    const [row] = await getDb()
      .update(layouts)
      .set({
        title: document.metadata.title,
        description: document.metadata.description ?? null,
        targetFramework: document.metadata.targetFramework,
        document,
        updatedAt: now,
      })
      .where(and(eq(layouts.id, id), eq(layouts.userId, userId)))
      .returning({
        id: layouts.id,
        title: layouts.title,
        description: layouts.description,
        targetFramework: layouts.targetFramework,
        createdAt: layouts.createdAt,
        updatedAt: layouts.updatedAt,
      });

    if (row) {
      return {
        id: row.id,
        title: row.title,
        description: row.description,
        targetFramework: row.targetFramework,
        document,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      };
    }
  } catch (err) {
    if (process.env.NODE_ENV === 'production') throw err;
    console.warn(
      '[LayoutStorage] Remote database update failed, saving to local fallback storage:',
      err instanceof Error ? err.message : err
    );
  }

  return await withLocalStoreLock(async () => {
    const records = await readLocalStore();
    const existing = records.find((r) => r.id === id && r.userId === userId);
    if (!existing) {
      return null;
    }

    const updatedRecord: StoredLayoutRecord = {
      id,
      userId,
      title: document.metadata.title,
      description: document.metadata.description ?? null,
      targetFramework: document.metadata.targetFramework,
      document,
      createdAt: existing.createdAt,
      updatedAt: now.toISOString(),
    };

    await writeLocalStore([...records.filter((r) => !(r.id === id && r.userId === userId)), updatedRecord]);

    return {
      id: updatedRecord.id,
      title: updatedRecord.title,
      description: updatedRecord.description,
      targetFramework: updatedRecord.targetFramework,
      document: updatedRecord.document,
      createdAt: updatedRecord.createdAt,
      updatedAt: updatedRecord.updatedAt,
    };
  });
}

export async function deleteLayout(id: string, userId: string): Promise<boolean> {
  try {
    const [deleted] = await getDb()
      .delete(layouts)
      .where(and(eq(layouts.id, id), eq(layouts.userId, userId)))
      .returning({ id: layouts.id });
    if (deleted) return true;
  } catch (err) {
    if (process.env.NODE_ENV === 'production') throw err;
    console.warn(
      '[LayoutStorage] Remote database delete failed, deleting from local fallback storage:',
      err instanceof Error ? err.message : err
    );
  }

  return await withLocalStoreLock(async () => {
    const records = await readLocalStore();
    const nextRecords = records.filter((r) => !(r.id === id && r.userId === userId));
    const localFound = nextRecords.length !== records.length;
    if (localFound) {
      await writeLocalStore(nextRecords);
      return true;
    }

    return false;
  });
}
