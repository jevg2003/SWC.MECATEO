import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";
import { getEnv } from "../env";
import * as schema from "./schema";

export type Db = NodePgDatabase<typeof schema>;

export function createDb(connectionString: string): { db: Db; pool: pg.Pool } {
  const pool = new pg.Pool({ connectionString, max: 10 });
  return { db: drizzle(pool, { schema }), pool };
}

declare global {
  var __db: { db: Db; pool: pg.Pool } | undefined;
}

/** One pool per process, kept across dev hot reloads. */
export function getDb(): Db {
  globalThis.__db ??= createDb(getEnv().DATABASE_URL);
  return globalThis.__db.db;
}

export interface TxContext {
  db: Db;
  /** Raw SQL on the same connection: the shape pg-boss expects in `send(..., { db })`. */
  executeSql: (text: string, values?: unknown[]) => Promise<{ rows: unknown[] }>;
}

/** Runs `fn` in one transaction on one pooled connection. `rollback` is for tests. */
export async function inTransaction<T>(pool: pg.Pool, fn: (tx: TxContext) => Promise<T>, options: { rollback?: boolean } = {}): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn({ db: drizzle(client, { schema }), executeSql: (text, values) => client.query(text, values) });
    await client.query(options.rollback ? "ROLLBACK" : "COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export function getPool(): pg.Pool {
  getDb();
  return globalThis.__db!.pool;
}
