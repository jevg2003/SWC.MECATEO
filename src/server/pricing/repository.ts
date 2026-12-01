import { randomUUID } from "node:crypto";
import { and, desc, eq, lte, sql } from "drizzle-orm";
import { costStructureSchema, DEFAULT_COST_STRUCTURE, type CostStructure } from "@/core/pricing/cost-structure";
import { saleContractSchema, type SaleContract } from "@/core/pricing/sale-contract";
import type { Db } from "../db/client";
import { quote } from "../db/schema";
import { costStructure, saleContract } from "./schema";

/** Current cost structure; version 0 is the unsaved default of DEC-04. */
export async function latestCosts(db: Db): Promise<{ version: number; value: CostStructure }> {
  const [row] = await db.select().from(costStructure).orderBy(desc(costStructure.version)).limit(1);
  // jsonb is validated on read: a broken row must fail, never fall back to defaults.
  return row ? { version: row.version, value: costStructureSchema.parse(row.value) } : { version: 0, value: DEFAULT_COST_STRUCTURE };
}

/** Must run inside a transaction: the lock serialises concurrent saves. */
export async function insertCosts(db: Db, value: CostStructure, editedBy: string): Promise<number> {
  await db.execute(sql`select pg_advisory_xact_lock(hashtext('cost_structure'))`);
  const version = (await latestCosts(db)).version + 1;
  await db.insert(costStructure).values({ version, value, editedBy });
  return version;
}

/** Latest version of every contract. */
export async function latestContracts(db: Db) {
  const rows = await db.selectDistinctOn([saleContract.contractId]).from(saleContract).orderBy(saleContract.contractId, desc(saleContract.version));
  return rows.map((row) => ({ ...row, value: saleContractSchema.parse(row.value) }));
}

/** New contract without `contractId`, otherwise its next version. Must run inside a transaction. */
export async function insertContract(db: Db, contractId: string | undefined, value: SaleContract, editedBy: string) {
  await db.execute(sql`select pg_advisory_xact_lock(hashtext('sale_contract'))`);
  const id = contractId ?? randomUUID();
  const [last] = await db.select().from(saleContract).where(eq(saleContract.contractId, id)).orderBy(desc(saleContract.version)).limit(1);
  const version = (last?.version ?? 0) + 1;
  await db.insert(saleContract).values({ contractId: id, version, value, editedBy });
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
