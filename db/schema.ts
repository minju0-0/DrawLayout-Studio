import { pgTable, uuid, text, jsonb, timestamp, index } from 'drizzle-orm/pg-core';
import type { LayoutASTDocument, FrameworkTarget } from '@/types/ast';

export const layouts = pgTable(
  'layouts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    // Clerk user id (e.g. "user_2abc..."), not a foreign key — Clerk owns that table.
    userId: text('user_id').notNull(),
    title: text('title').notNull(),
    description: text('description'),
    targetFramework: text('target_framework').$type<FrameworkTarget>().notNull(),
    // Full LayoutASTDocument (version, metadata, tokens, root) as a single JSONB blob —
    // this is the source of truth; title/targetFramework above are denormalized for fast listing.
    document: jsonb('document').$type<LayoutASTDocument>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index('layouts_user_id_idx').on(table.userId),
    index('layouts_user_id_updated_at_idx').on(table.userId, table.updatedAt),
  ]
);

export type LayoutRow = typeof layouts.$inferSelect;
export type NewLayoutRow = typeof layouts.$inferInsert;