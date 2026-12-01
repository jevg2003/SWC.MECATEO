import { and, count, desc, eq, inArray, isNull, lt, sql } from "drizzle-orm";
import type { CompanyId } from "@/contracts/shared/company";
import type { Db } from "./client";
import { auditLog, importBatch, operation } from "./schema";

export type OperationRow = typeof operation.$inferSelect;
export type NewOperation = typeof operation.$inferInsert;

const ofCompany = (companyId: CompanyId, id: number) => and(eq(operation.companyId, companyId), eq(operation.id, id));

/** Postgres allows 65535 parameters per statement. */
const CHUNK = 500;
const chunks = <T>(items: readonly T[]) => Array.from({ length: Math.ceil(items.length / CHUNK) }, (_, i) => items.slice(i * CHUNK, (i + 1) * CHUNK));

/** Skips a row whose duplicate key is already active; returns only what was inserted. */
export async function insertOperations(db: Db, companyId: CompanyId, rows: readonly Omit<NewOperation, "companyId">[]): Promise<OperationRow[]> {
  const inserted: OperationRow[] = [];
  for (const chunk of chunks(rows)) inserted.push(...(await db.insert(operation).values(chunk.map((row) => ({ ...row, companyId }))).onConflictDoNothing().returning()));
  return inserted;
}

/** Duplicate key to id, for the keys held by an operation that is not voided. */
export async function activeIdsByKey(db: Db, companyId: CompanyId, keys: readonly string[]): Promise<Map<string, number>> {
  const found = new Map<string, number>();
  for (const chunk of chunks(keys)) {
    const rows = await db
      .select({ id: operation.id, key: operation.dedupeKey })
      .from(operation)
      .where(and(eq(operation.companyId, companyId), inArray(operation.dedupeKey, chunk), isNull(operation.voidedAt)));
    for (const row of rows) found.set(row.key, row.id);
  }
  return found;
}

/** Locks the row until the transaction ends, so an edit and a void cannot cross. */
export async function lockOperation(db: Db, companyId: CompanyId, id: number): Promise<OperationRow | null> {
  const [row] = await db.select().from(operation).where(ofCompany(companyId, id)).for("update");
  return row ?? null;
}

export async function updateOperation(db: Db, companyId: CompanyId, id: number, changes: Partial<Omit<NewOperation, "companyId">>): Promise<OperationRow> {
  const [row] = await db
    .update(operation)
    .set({ ...changes, updatedAt: sql`now()` })
    .where(ofCompany(companyId, id))
    .returning();
  return row;
}

/** Newest operation date first, voided ones included. */
export async function listOperations(db: Db, companyId: CompanyId, page: number, pageSize: number) {
  const rows = await db
    .select()
    .from(operation)
    .where(eq(operation.companyId, companyId))
    .orderBy(desc(operation.date), desc(operation.id))
    .limit(pageSize)
    .offset((page - 1) * pageSize);
  const [{ total }] = await db.select({ total: count() }).from(operation).where(eq(operation.companyId, companyId));
  return { rows, total };
}

export async function insertOperationAudit(
  db: Db,
  companyId: CompanyId,
  actor: string,
  action: string,
  entries: readonly { id: number; before?: OperationRow; after: OperationRow }[],
): Promise<void> {
  for (const chunk of chunks(entries)) {
    await db.insert(auditLog).values(chunk.map(({ id, before, after }) => ({ companyId, actor, action, entity: `operation:${id}`, before: before ?? null, after })));
  }
}

export async function insertImportBatch(db: Db, companyId: CompanyId, batch: Omit<typeof importBatch.$inferInsert, "companyId">): Promise<string> {
  const [row] = await db.insert(importBatch).values({ ...batch, companyId }).returning({ id: importBatch.id });
  return row.id;
}

/** Previews nobody confirmed, a day after they expired. Confirmed ones stay: their operations point at them. */
export async function purgeExpiredBatches(db: Db, companyId: CompanyId): Promise<void> {
  await db.delete(importBatch).where(and(eq(importBatch.companyId, companyId), isNull(importBatch.confirmedAt), lt(importBatch.expiresAt, sql`now() - interval '1 day'`)));
}

/** Locks the batch so two confirmations run one after the other. */
export async function lockImportBatch(db: Db, companyId: CompanyId, id: string, createdBy: string) {
  const [row] = await db
    .select()
    .from(importBatch)
    .where(and(eq(importBatch.companyId, companyId), eq(importBatch.id, id), eq(importBatch.createdBy, createdBy)))
    .for("update");
  return row ?? null;
}

export async function markBatchConfirmed(db: Db, companyId: CompanyId, id: string): Promise<void> {
  await db.update(importBatch).set({ confirmedAt: sql`now()` }).where(and(eq(importBatch.companyId, companyId), eq(importBatch.id, id)));
}
