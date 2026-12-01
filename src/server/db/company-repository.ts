import { asc, isNull } from "drizzle-orm";
import type { CompanyId } from "@/contracts/shared/company";
import type { Db } from "./client";
import { company } from "./schema";

/** The company migration 0006 creates and BOOTSTRAP_ADMIN_EMAILS administers. */
export const INITIAL_COMPANY_SLUG = "cafe-cali";

export async function activeCompanyIds(db: Db): Promise<CompanyId[]> {
  const rows = await db.select({ id: company.id }).from(company).where(isNull(company.archivedAt)).orderBy(asc(company.createdAt), asc(company.id));
  return rows.map((row) => row.id);
}

/** Runs a job once per active company: one failure never stops the others, and the job still fails. */
export async function forEachCompany(db: Db, work: (companyId: CompanyId) => Promise<void>): Promise<void> {
  const failures: unknown[] = [];
  for (const id of await activeCompanyIds(db)) await work(id).catch((error: unknown) => failures.push(error));
  if (failures.length > 0) throw failures[0];
}
