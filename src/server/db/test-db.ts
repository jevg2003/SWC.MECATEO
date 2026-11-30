import { afterAll } from "vitest";
import { createDb, inTransaction, type TxContext } from "./client";

/** Real Postgres tests run when DATABASE_URL is set; in CI a missing URL must fail, not skip. */
export const hasTestDb = Boolean(process.env.DATABASE_URL) || Boolean(process.env.CI);

/** One pool per test file; every test runs in a transaction that is rolled back. */
export function useTestDb() {
  const { pool } = createDb(process.env.DATABASE_URL ?? "");
  afterAll(() => pool.end());
  return {
    pool,
    rollback: <T>(fn: (tx: TxContext) => Promise<T>) => inTransaction(pool, fn, { rollback: true }),
  };
}
