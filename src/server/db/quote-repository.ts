import { and, desc, eq, sql } from "drizzle-orm";
import { quote } from "./schema";
import type { Db } from "./client";

export type NewQuote = typeof quote.$inferInsert;
export type Quote = typeof quote.$inferSelect;
export type Indicator = Quote["indicator"];

export async function insertQuote(db: Db, values: NewQuote): Promise<Quote> {
  const [row] = await db.insert(quote).values(values).returning();
  if (!row) throw new Error("insertQuote returned no row");
  return row;
}

/** Serialises writers of one quote until commit; take it before deciding from what is already stored. */
export const lockQuote = (db: Db, indicator: Indicator, valueDate: string) => db.execute(sql`select pg_advisory_xact_lock(hashtext(${`quote:${indicator}:${valueDate}`}))`);

/**
 * Saves a quote for (indicator, value_date): the same value as the latest version adds nothing;
 * a different value adds the next version (version 1 is never modified). Call it inside a
 * transaction: the advisory lock serialises concurrent saves of the same key until commit.
 */
export async function saveQuoteVersion(db: Db, values: Omit<NewQuote, "version">): Promise<{ quote: Quote; created: boolean }> {
  await lockQuote(db, values.indicator, values.valueDate);
  const [latest] = await db
    .select({ row: quote, same: sql<boolean>`${quote.value} = ${values.value}::numeric` })
    .from(quote)
    .where(and(eq(quote.indicator, values.indicator), eq(quote.valueDate, values.valueDate)))
    .orderBy(desc(quote.version))
    .limit(1);
  if (latest?.same) return { quote: latest.row, created: false };
  return { quote: await insertQuote(db, { ...values, version: (latest?.row.version ?? 0) + 1 }), created: true };
}

/** Latest version of the latest value date strictly before `valueDate`. */
export async function previousQuote(db: Db, indicator: Indicator, valueDate: string): Promise<Quote | null> {
  const [row] = await db
    .select()
    .from(quote)
    .where(and(eq(quote.indicator, indicator), sql`${quote.valueDate} < ${valueDate}`))
    .orderBy(desc(quote.valueDate), desc(quote.version))
    .limit(1);
  return row ?? null;
}

/** Latest version per value date, newest first, for one indicator. */
export async function quoteSeries(db: Db, indicator: Indicator, limit: number): Promise<Quote[]> {
  return db
    .selectDistinctOn([quote.valueDate])
    .from(quote)
    .where(eq(quote.indicator, indicator))
    .orderBy(desc(quote.valueDate), desc(quote.version))
    .limit(limit);
}
