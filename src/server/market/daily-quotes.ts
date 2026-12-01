import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import type { PgBoss } from "pg-boss";
import { AppError } from "@/contracts/shared/errors";
import type { DailyQuotesInput, DailyQuotesResult, QuoteWarning } from "@/contracts/shared/market";
import { isBusinessDay } from "@/core/time/business-calendar";
import type { Actor } from "../context";
import type { Db, TxContext } from "../db/client";
import { previousQuote, saveQuoteVersion, type Indicator } from "../db/quote-repository";
import { auditLog, holiday } from "../db/schema";
import { PRICING_SNAPSHOT_QUEUE } from "../jobs/queues";
import { readSetting } from "../settings/settings";

const LINES: { indicator: Indicator; field: "fncFr94" | "kcClose" | "pasilla"; unit: string; label: string }[] = [
  { indicator: "FNC_FR94", field: "fncFr94", unit: "COP/carga", label: "Precio interno FNC FR 94" },
  { indicator: "KC_CLOSE", field: "kcClose", unit: "USc/lb", label: "Cierre contrato C" },
  { indicator: "FNC_PASILLA", field: "pasilla", unit: "COP/kg", label: "Precio de la pasilla" },
];

const pct = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 });
const amount = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 });

/** ADMIN, or a USER with loads_daily_price (DEC-11). */
export function assertCanLoadDailyPrice(actor: Actor): void {
  if (actor.role !== "ADMIN" && !actor.loadsDailyPrice) throw new AppError("FORBIDDEN", "Sin permiso para cargar el precio diario");
}

async function warningsFor(db: Db, input: DailyQuotesInput, actor: Actor): Promise<QuoteWarning[]> {
  const warnings: QuoteWarning[] = [];
  const holidays = await db.select({ date: holiday.date }).from(holiday).where(eq(holiday.date, input.valueDate));
  if (!isBusinessDay(input.valueDate, new Set(holidays.map((h) => h.date)))) {
    warnings.push({ kind: "NON_BUSINESS_DAY", message: `${input.valueDate} es fin de semana o festivo: el contrato C no cierra ese día` });
  }
  const { variationWarningPct } = await readSetting(db, actor.companyId, "market.sources");
  for (const line of LINES) {
    const previous = await previousQuote(db, line.indicator, input.valueDate);
    if (!previous) continue;
    // Percent for a warning only, never stored: Number precision is enough here.
    const change = ((Number(input[line.field]) - Number(previous.value)) / Number(previous.value)) * 100;
    if (Math.abs(change) > variationWarningPct) {
      warnings.push({
        kind: "VARIATION",
        message: `${line.label}: varía ${pct.format(change)} % frente al último dato (${amount.format(Number(previous.value))} del ${previous.valueDate})`,
      });
    }
  }
  return warnings;
}

/**
 * Manual daily FNC form (F1-6, DEC-06). Without `confirm`, warnings stop the save. The quotes,
 * the audit row and the pricing.snapshot job share the caller's transaction.
 */
export async function saveDailyQuotes(tx: TxContext, boss: Pick<PgBoss, "send">, input: DailyQuotesInput, actor: Actor): Promise<DailyQuotesResult> {
  assertCanLoadDailyPrice(actor);
  if (!input.confirm) {
    const warnings = await warningsFor(tx.db, input, actor);
    const [first, ...rest] = warnings;
    if (first) return { status: "NEEDS_CONFIRMATION", warnings: [first, ...rest] };
  }

  const versions: Extract<DailyQuotesResult, { status: "SAVED" }>["versions"] = [];
  for (const line of LINES) {
    const { quote, created } = await saveQuoteVersion(tx.db, {
      indicator: line.indicator,
      valueDate: input.valueDate,
      value: input[line.field],
      unit: line.unit,
      source: "manual",
      enteredBy: actor.email,
    });
    versions.push({ indicator: line.indicator, version: quote.version, created });
  }

  if (versions.some((v) => v.created)) {
    await tx.db.insert(auditLog).values({ actor: actor.email, action: "quote.save_daily", entity: `quote:${input.valueDate}`, after: versions });
    const priced = versions.filter((v) => v.indicator !== "FNC_PASILLA").map((v) => `${v.indicator}:${v.version}`).join("|");
    const hash = createHash("sha256").update(priced).digest("hex").slice(0, 16);
    await boss.send(PRICING_SNAPSHOT_QUEUE, { valueDate: input.valueDate }, { singletonKey: `snapshot:${input.valueDate}:${hash}`, db: tx });
  }
  return { status: "SAVED", valueDate: input.valueDate, versions };
}
