import { desc, sql } from "drizzle-orm";
import type { Db } from "./client";
import { trmRate } from "./schema";

export interface TrmRateInput {
  validFrom: string;
  validTo: string | null;
  value: string;
}
export type TrmRate = typeof trmRate.$inferSelect;

/** One row per validity range, never expanded per day (DEC-26). A stored range is left untouched. */
export async function insertTrmRates(db: Db, rates: readonly TrmRateInput[]): Promise<number> {
  if (rates.length === 0) return 0;
  const inserted = await db.insert(trmRate).values([...rates]).onConflictDoNothing({ target: trmRate.validFrom }).returning({ id: trmRate.id });
  return inserted.length;
}

/** The rate whose range covers `day`: valid_from ≤ day ≤ valid_to (an open end covers its first day only). */
export async function trmForDate(db: Db, day: string): Promise<TrmRate | null> {
  const [row] = await db
    .select()
    .from(trmRate)
    .where(sql`${trmRate.validFrom} <= ${day} and coalesce(${trmRate.validTo}, ${trmRate.validFrom}) >= ${day}`)
    .orderBy(desc(trmRate.validFrom))
    .limit(1);
  return row ?? null;
}

/** Newest ranges first. */
export async function trmSeries(db: Db, limit: number): Promise<TrmRate[]> {
  return db.select().from(trmRate).orderBy(desc(trmRate.validFrom)).limit(limit);
}
