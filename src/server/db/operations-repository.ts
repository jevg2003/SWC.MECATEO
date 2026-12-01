import { and, count, desc, eq, inArray, isNull, lte, sql } from "drizzle-orm";
import type { Db } from "./client";
import { auditLog, importBatch, operation, setting } from "./schema";

export type OperationRow = typeof operation.$inferSelect;
export type NewOperation = typeof operation.$inferInsert;

/** Postgres allows 65535 parameters per statement. */
const CHUNK = 500;
const chunks = <T>(items: readonly T[]) => Array.from({ length: Math.ceil(items.length / CHUNK) }, (_, i) => items.slice(i * CHUNK, (i + 1) * CHUNK));

/** Skips a row whose duplicate key is already active; returns only what was inserted. */
export async function insertOperations(db: Db, rows: readonly NewOperation[]): Promise<OperationRow[]> {
  const inserted: OperationRow[] = [];
  for (const chunk of chunks(rows)) inserted.push(...(await db.insert(operation).values(chunk).onConflictDoNothing().returning()));
  return inserted;
}

/** Duplicate key to id, for the keys held by an operation that is not voided. */
export async function activeIdsByKey(db: Db, keys: readonly string[]): Promise<Map<string, number>> {
  const found = new Map<string, number>();
  for (const chunk of chunks(keys)) {
    const rows = await db
      .select({ id: operation.id, key: operation.dedupeKey })
      .from(operation)
      .where(and(inArray(operation.dedupeKey, chunk), isNull(operation.voidedAt)));
    for (const row of rows) found.set(row.key, row.id);
  }
  return found;
}

/** Locks the row until the transaction ends, so an edit and a void cannot cross. */
export async function lockOperation(db: Db, id: number): Promise<OperationRow | null> {
  const [row] = await db.select().from(operation).where(eq(operation.id, id)).for("update");
  return row ?? null;
}

export async function updateOperation(db: Db, id: number, changes: Partial<NewOperation>): Promise<OperationRow> {
  const [row] = await db
    .update(operation)
    .set({ ...changes, updatedAt: sql`now()` })
    .where(eq(operation.id, id))
    .returning();
  return row;
}

/** Newest operation date first, voided ones included. */
export async function listOperations(db: Db, page: number, pageSize: number) {
  const rows = await db
    .select()
    .from(operation)
    .orderBy(desc(operation.date), desc(operation.id))
    .limit(pageSize)
    .offset((page - 1) * pageSize);
  const [{ total }] = await db.select({ total: count() }).from(operation);
  return { rows, total };
}

export async function insertOperationAudit(
  db: Db,
  actor: string,
  action: string,
  entries: readonly { id: number; before?: OperationRow; after: OperationRow }[],
): Promise<void> {
  for (const chunk of chunks(entries)) {
    await db.insert(auditLog).values(chunk.map(({ id, before, after }) => ({ actor, action, entity: `operation:${id}`, before: before ?? null, after })));
  }
}

/** The newest stored value of a setting that was already in force before `instant`. */
export async function settingInForce(db: Db, key: string, instant: Date): Promise<unknown> {
  const [row] = await db
    .select({ value: setting.value })
    .from(setting)
    .where(and(eq(setting.key, key), lte(setting.validFrom, instant)))
    .orderBy(desc(setting.validFrom))
    .limit(1);
  return row?.value;
}

export async function insertImportBatch(db: Db, batch: typeof importBatch.$inferInsert): Promise<string> {
  const [row] = await db.insert(importBatch).values(batch).returning({ id: importBatch.id });
  return row.id;
}

/** Locks the batch so two confirmations run one after the other. */
export async function lockImportBatch(db: Db, id: string, createdBy: string) {
  const [row] = await db
    .select()
    .from(importBatch)
    .where(and(eq(importBatch.id, id), eq(importBatch.createdBy, createdBy)))
    .for("update");
  return row ?? null;
}

export async function markBatchConfirmed(db: Db, id: string): Promise<void> {
  await db.update(importBatch).set({ confirmedAt: sql`now()` }).where(eq(importBatch.id, id));
}
