import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

declare global {
  var __drizzleSqlClient: ReturnType<typeof postgres> | undefined;
  var __drizzleConnectionString: string | undefined;
}

function getSqlClient(): ReturnType<typeof postgres> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      'DATABASE_URL is not set. Copy .env.local.example to .env.local and configure your Postgres connection string.'
    );
  }

  if (globalThis.__drizzleSqlClient && globalThis.__drizzleConnectionString === connectionString) {
    return globalThis.__drizzleSqlClient;
  }

  // Close previous client if connection string changed
  if (globalThis.__drizzleSqlClient && globalThis.__drizzleConnectionString !== connectionString) {
    try {
      void globalThis.__drizzleSqlClient.end();
    } catch {}
  }

  const max = process.env.DB_MAX_CONNECTIONS
    ? parseInt(process.env.DB_MAX_CONNECTIONS, 10)
    : process.env.NODE_ENV === 'production'
      ? 10
      : 5;

  const client = postgres(connectionString, {
    max,
    idle_timeout: 20,
    connect_timeout: 10,
    max_lifetime: 60 * 30,
  });

  if (process.env.NODE_ENV !== 'production') {
    globalThis.__drizzleSqlClient = client;
    globalThis.__drizzleConnectionString = connectionString;
  }

  return client;
}

// Route modules are evaluated at build time, even on a sandbox-only deployment.
function connect() {
  return drizzle(getSqlClient(), { schema });
}

let database: ReturnType<typeof connect> | undefined;
export function getDb() {
  return database ??= connect();
}
export { layouts } from './schema';
export type { LayoutRow, NewLayoutRow } from './schema';