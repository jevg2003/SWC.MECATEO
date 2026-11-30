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
