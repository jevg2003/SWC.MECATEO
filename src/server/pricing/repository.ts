import { randomUUID } from "node:crypto";
import { and, desc, eq, lte, sql } from "drizzle-orm";
import type { CompanyId } from "@/contracts/shared/company";
import { AppError } from "@/contracts/shared/errors";
import { costStructureSchema, type CostStructure } from "@/core/pricing/cost-structure";
import { DEFAULT_COST_STRUCTURE } from "@/core/pricing/default-cost-structure";
import { saleContractSchema, type SaleContract } from "@/core/pricing/sale-contract";
import type { Db } from "../db/client";
import { quote } from "../db/schema";
import { costStructure, saleContract } from "./schema";

/** Current cost structure; version 0 is the unsaved default of DEC-04. */
export async function latestCosts(db: Db, companyId: CompanyId): Promise<{ version: number; value: CostStructure }> {
  const [row] = await db.select().from(costStructure).where(eq(costStructure.companyId, companyId)).orderBy(desc(costStructure.version)).limit(1);
  // jsonb is validated on read: a broken row must fail, never fall back to defaults.
  return row ? { version: row.version, value: costStructureSchema.parse(row.value) } : { version: 0, value: DEFAULT_COST_STRUCTURE };
}

/** Must run inside a transaction: the lock serialises concurrent saves. */
export async function insertCosts(db: Db, companyId: CompanyId, value: CostStructure, editedBy: string): Promise<number> {
  await db.execute(sql`select pg_advisory_xact_lock(hashtext('cost_structure'))`);
  const version = (await latestCosts(db, companyId)).version + 1;
  await db.insert(costStructure).values({ companyId, version, value, editedBy });
  return version;
}

/** Latest version of every contract. */
export async function latestContracts(db: Db, companyId: CompanyId) {
  const rows = await db.selectDistinctOn([saleContract.contractId]).from(saleContract).where(eq(saleContract.companyId, companyId)).orderBy(saleContract.contractId, desc(saleContract.version));
  return rows.map((row) => ({ ...row, value: saleContractSchema.parse(row.value) }));
}

/** New contract without `contractId`, otherwise its next version. Must run inside a transaction. */
export async function insertContract(db: Db, companyId: CompanyId, contractId: string | undefined, value: SaleContract, editedBy: string) {
  await db.execute(sql`select pg_advisory_xact_lock(hashtext('sale_contract'))`);
  const id = contractId ?? randomUUID();
  const [last] = await db.select().from(saleContract).where(and(eq(saleContract.companyId, companyId), eq(saleContract.contractId, id))).orderBy(desc(saleContract.version)).limit(1);
  // An id of another company looks exactly like one that does not exist.
  if (contractId && !last) throw new AppError("NOT_FOUND", "El contrato no existe");
  const version = (last?.version ?? 0) + 1;
  await db.insert(saleContract).values({ companyId, contractId: id, version, value, editedBy });
  return { contractId: id, version, before: last?.value ?? null };
}

/** Latest version of each indicator of exactly that value date. */
export async function quotesOfDay(db: Db, valueDate: string) {
  return db
    .selectDistinctOn([quote.indicator])
    .from(quote)
    .where(eq(quote.valueDate, valueDate))
    .orderBy(quote.indicator, desc(quote.version));
}

/** Latest day, up to `today`, with an FNC price. */
export async function latestQuoteDay(db: Db, today: string): Promise<string | null> {
  const [row] = await db
    .select({ valueDate: quote.valueDate })
    .from(quote)
    .where(and(eq(quote.indicator, "FNC_FR94"), lte(quote.valueDate, today)))
    .orderBy(desc(quote.valueDate))
    .limit(1);
  return row?.valueDate ?? null;
}
