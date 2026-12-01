import { and, desc, eq, gte, isNull, lte } from "drizzle-orm";
import { Decimal } from "decimal.js";
import type { z } from "zod";
import type { comparisonInput, Comparison } from "@/contracts/operations";
import type { CompanyId } from "@/contracts/shared/company";
import { average, copPerCarga, summarize } from "@/core/pricing/market-comparison";
import { addDaysToKey, bogotaDateKey } from "@/core/time/bogota";
import type { Db } from "../db/client";
import { competitorPrice, operation, quote } from "../db/schema";

const DEFAULT_DAYS = 30;

/** The company's own prices against the FNC price and the competitor prices of the same period. */
export async function compareWithMarket(db: Db, companyId: CompanyId, input: z.input<typeof comparisonInput>, now = new Date()): Promise<Comparison> {
  const to = input.to ?? bogotaDateKey(now);
  const from = input.from ?? addDaysToKey(to, -DEFAULT_DAYS);
  const coffeeType = input.coffeeType ?? "pergamino_seco";

  const operations = await db
    .select()
    .from(operation)
    .where(and(eq(operation.companyId, companyId), eq(operation.coffeeType, coffeeType), isNull(operation.voidedAt), gte(operation.date, from), lte(operation.date, to)));
  // The FNC quotes dry parchment only; the latest version of each day.
  const quotes =
    coffeeType === "pergamino_seco"
      ? await db
          .selectDistinctOn([quote.valueDate])
          .from(quote)
          .where(and(eq(quote.indicator, "FNC_FR94"), eq(quote.filled, false), gte(quote.valueDate, from), lte(quote.valueDate, to)))
          .orderBy(desc(quote.valueDate), desc(quote.version))
      : [];
  const rivals = await db
    .select()
    .from(competitorPrice)
    .where(and(eq(competitorPrice.companyId, companyId), eq(competitorPrice.coffeeType, coffeeType), gte(competitorPrice.date, from), lte(competitorPrice.date, to)));

  const fnc = average(quotes.map((row) => new Decimal(row.value)))?.toDecimalPlaces(0) ?? null;
  const competitors = average(rivals.map((row) => copPerCarga({ unitPrice: row.price, priceUnit: row.unit, currency: "COP", trm: null })!))?.toDecimalPlaces(0) ?? null;
  const own = (type: "COMPRA" | "VENTA") => summarize(operations.filter((row) => row.operationType === type), fnc, competitors);

  return {
    from,
    to,
    coffeeType,
    purchases: own("COMPRA"),
    sales: own("VENTA"),
    market: { fncCopCarga: fnc?.toFixed() ?? null, days: quotes.length },
    competitors: { copCarga: competitors?.toFixed() ?? null, prices: rivals.length },
  };
}
