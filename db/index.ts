import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

declare global {
  // eslint-disable-next-line no-var
  var __drizzleSqlClient: ReturnType<typeof postgres> | undefined;
}

function createSqlClient(): ReturnType<typeof postgres> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      'DATABASE_URL is not set. Copy .env.local.example to .env.local and configure your Postgres connection string.'
    );
  }
  return postgres(connectionString, { max: 1 });
}

// Reuse the connection across Next.js dev hot-reloads instead of opening a new pool per reload.
const sqlClient = globalThis.__drizzleSqlClient ?? createSqlClient();
if (process.env.NODE_ENV !== 'production') {
  globalThis.__drizzleSqlClient = sqlClient;
}

export const db = drizzle(sqlClient, { schema });
export { layouts } from './schema';
export type { LayoutRow, NewLayoutRow } from './schema';