import { and, eq, inArray } from "drizzle-orm";
import type { PgBoss } from "pg-boss";
import type { TxContext } from "../../db/client";
import { lockQuote, previousQuote, saveQuoteVersion } from "../../db/quote-repository";
import { quote } from "../../db/schema";
import { enqueueSnapshot } from "../../market/enqueue-snapshot";
import { fetchNyCoffee, type NyCoffee } from "./coffee";

export type NyCapture = { status: "saved"; valueDate: string; created: boolean };

/**
 * Stores today's contract C quote from a second source. The FNC sheet (or a person) is the official source of the
 * close: if one is already stored for the day, this does nothing. A jump above the warning threshold is not stored.
 */
export async function captureNy(
  tx: TxContext,
  boss: Pick<PgBoss, "send">,
  key: string,
  warningPct: number,
  read: () => Promise<NyCoffee> = () => fetchNyCoffee(key),
): Promise<NyCapture> {
  const reading = await read();
  await lockQuote(tx.db, "KC_CLOSE", reading.valueDate);
  const previous = await previousQuote(tx.db, "KC_CLOSE", reading.valueDate);
  if (previous) {
    const change = Math.abs((Number(reading.price) - Number(previous.value)) / Number(previous.value)) * 100;
    if (change > warningPct) throw new Error(`KC_CLOSE varía más de ${warningPct} %: cargue el dato a mano`);
  }
  const [official] = await tx.db
    .select({ id: quote.id })
    .from(quote)
    .where(and(eq(quote.indicator, "KC_CLOSE"), eq(quote.valueDate, reading.valueDate), inArray(quote.source, ["pdf_auto", "manual"])))
    .limit(1);
  if (official) return { status: "saved", valueDate: reading.valueDate, created: false };
  const saved = await saveQuoteVersion(tx.db, { indicator: "KC_CLOSE", valueDate: reading.valueDate, value: reading.price, unit: "USc/lb", source: "api_kc" });
  if (saved.created) await enqueueSnapshot(tx, boss, reading.valueDate, [{ indicator: "KC_CLOSE", version: saved.quote.version }]);
  return { status: "saved", valueDate: reading.valueDate, created: saved.created };
}
