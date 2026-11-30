import { quote } from "./schema";
import type { Db } from "./client";

export type NewQuote = typeof quote.$inferInsert;
export type Quote = typeof quote.$inferSelect;

export async function insertQuote(db: Db, values: NewQuote): Promise<Quote> {
  const [row] = await db.insert(quote).values(values).returning();
  if (!row) throw new Error("insertQuote returned no row");
  return row;
}
