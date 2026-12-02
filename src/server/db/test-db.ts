import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll } from "vitest";
import type { CompanyId } from "@/contracts/shared/company";
import { createDb, inTransaction, type Db, type TxContext } from "./client";
import { INITIAL_COMPANY_SLUG } from "./company-repository";
import { appUser, coffeeType, company, companyCoffeeType, companyMember } from "./schema";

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

/** The company the migration creates. */
export async function initialCompanyId(db: Db): Promise<CompanyId> {
  const [row] = await db.select({ id: company.id }).from(company).where(eq(company.slug, INITIAL_COMPANY_SLUG));
  return row!.id;
}

export async function createTestCompany(db: Db): Promise<CompanyId> {
  const [row] = await db.insert(company).values({ slug: `t-${randomUUID()}`, name: "Empresa de prueba", createdBy: "test" }).returning({ id: company.id });
  // Like a company created in the app without choosing: every type of the catalog.
  const types = await db.select({ code: coffeeType.code }).from(coffeeType);
  await db.insert(companyCoffeeType).values(types.map(({ code }) => ({ companyId: row!.id, code })));
  return row!.id;
}

export async function addMember(db: Db, companyId: CompanyId, email: string, role: "ADMIN" | "USER", loadsDailyPrice = false): Promise<void> {
  await db.insert(appUser).values({ email }).onConflictDoNothing();
  await db.insert(companyMember).values({ companyId, email, role, loadsDailyPrice });
}
