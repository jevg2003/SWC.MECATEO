import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import type { CompanyId } from "@/contracts/shared/company";
import { bogotaDateKey, bogotaStartOfDay } from "@/core/time/bogota";
import { isBusinessDay } from "@/core/time/business-calendar";
import { bandLow } from "@/core/pricing/band";
import { computeMaxPayablePrice, type MarketInputs, type PriceResult } from "@/core/pricing/pmp";
import type { SaleContract } from "@/core/pricing/sale-contract";
import { listCatalog } from "../db/catalog-repository";
import type { Db } from "../db/client";
import { holiday } from "../db/schema";
import { trmForDate } from "../db/trm-repository";
import { readSetting } from "../settings/settings";
import { latestContracts, latestCosts, quotesOfDay } from "./repository";
import { pmpResult, userBand } from "./schema";

/** The band is published once a day at 17:00 Bogota, or when the data arrives if later (DEC-27). */
export const PUBLISH_HOUR = 17;

export const isAfterPublishTime = (now: Date) => now.getTime() >= bogotaStartOfDay(bogotaDateKey(now)).getTime() + PUBLISH_HOUR * 3_600_000;

/** Everything a calculation reads from the database for one value date. */
export async function loadPricingData(db: Db, companyId: CompanyId, valueDate: string) {
  const quotes = await quotesOfDay(db, valueDate);
  const of = (indicator: string) => quotes.find((q) => q.indicator === indicator)?.value;
  const trm = await trmForDate(db, valueDate);
  const market: MarketInputs = { fncFr94: of("FNC_FR94"), kc: of("KC_CLOSE"), pasillaPrice: of("FNC_PASILLA"), trm: trm?.value };
  const { yieldTable } = await listCatalog(db);
  const { publishedFr, stepCopCarga } = await readSetting(db, companyId, "pricing.band");
  return {
    market,
    quoteVersions: Object.fromEntries(quotes.map((q) => [q.indicator, q.version])),
    yieldVersion: yieldTable?.version ?? 0,
    yieldRows: yieldTable?.rows ?? [],
    publishedFr,
    step: stepCopCarga,
    costs: await latestCosts(db, companyId),
  };
}

export type PricingData = Awaited<ReturnType<typeof loadPricingData>>;

export const computeFor = (data: PricingData, contract: SaleContract, fr: number): PriceResult =>
  computeMaxPayablePrice({ contract, costs: data.costs.value, fr, market: data.market, yieldRows: data.yieldRows });

/** Computes and stores one pmp_result per active contract and published FR. Same inputs, no new row. */
export async function computeSnapshot(db: Db, companyId: CompanyId, valueDate: string) {
  const data = await loadPricingData(db, companyId, valueDate);
  const contracts = (await latestContracts(db, companyId)).filter((c) => c.value.active);
  const rows = contracts.flatMap((contract) => data.publishedFr.map((fr) => ({ contract, fr, result: computeFor(data, contract.value, fr) })));
  for (const { contract, fr, result } of rows) {
    const inputs = { fr, market: data.market, quoteVersions: data.quoteVersions, yieldVersion: data.yieldVersion };
    const versions = { contractVersion: contract.version, costVersion: data.costs.version };
    await db
      .insert(pmpResult)
      .values({
        companyId,
        valueDate,
        contractId: contract.contractId,
        ...versions,
        coffeeType: contract.value.coffeeType,
        fr,
        quoteVersions: data.quoteVersions,
        inputs,
        inputsHash: createHash("sha256").update(JSON.stringify({ ...inputs, ...versions })).digest("hex"),
        result,
        computedAt: sql`clock_timestamp()`,
      })
      .onConflictDoNothing();
  }
  return { data, rows };
}

/** The reference contracts of a type and FR: the ones marked as such, otherwise all of them (DEC-05). */
export function referenceCandidates<T extends { contract: { value: SaleContract } }>(rows: T[]): T[] {
  const marked = rows.filter((r) => r.contract.value.isReference);
  return marked.length > 0 ? marked : rows;
}

type Computed = Extract<PriceResult, { pmpExact: string }>;
/** Lowest price among computed results (conservative, DEC-05). */
export const lowestOf = <T extends { result: Computed }>(rows: T[]): T | undefined =>
  [...rows].sort((a, b) => Number(a.result.pmpExact) - Number(b.result.pmpExact))[0];

const isComputed = <T extends { result: PriceResult }>(row: T): row is T & { result: Computed } => row.result.status !== "MISSING_INPUT";

/** True when `valueDate` is today, a business day, and 17:00 has passed. */
export async function canPublish(db: Db, valueDate: string, now: Date): Promise<boolean> {
  if (valueDate !== bogotaDateKey(now) || !isAfterPublishTime(now)) return false;
  const holidays = await db.select({ date: holiday.date }).from(holiday);
  return isBusinessDay(valueDate, new Set(holidays.map((h) => h.date)));
}

/**
 * Publishes the day's band per coffee type and FR. A published row is never changed. `pending`
 * counts the bands still waiting for market data. No row for an incomplete structure or an FR
 * without a yield table row.
 */
export async function publishBands(db: Db, companyId: CompanyId, valueDate: string, now: Date): Promise<{ published: number; pending: number }> {
  if (!(await canPublish(db, valueDate, now))) return { published: 0, pending: 0 };
  const { data, rows } = await computeSnapshot(db, companyId, valueDate);
  const groups = Map.groupBy(rows, (r) => `${r.contract.value.coffeeType}|${r.fr}`);
  let published = 0;
  let pending = 0;
  for (const group of groups.values()) {
    const candidates = referenceCandidates(group);
    const missing = candidates.flatMap((c) => (c.result.status === "MISSING_INPUT" ? c.result.missing : []));
    if (missing.length > 0) {
      // A candidate without data could be the lowest one: publish none of them yet.
      if (!missing.includes("yieldRow")) pending += 1;
      continue;
    }
    const computed = candidates.filter(isComputed);
    if (computed.some((c) => c.result.status === "INCOMPLETE_STRUCTURE" || c.result.yieldRowMissing)) continue;
    const chosen = lowestOf(computed);
    if (!chosen) continue;
    const viable = chosen.result.status === "OK";
    const inserted = await db
      .insert(userBand)
      .values({
        companyId,
        valueDate,
        coffeeType: chosen.contract.value.coffeeType,
        fr: chosen.fr,
        status: viable ? "OK" : "NOT_VIABLE",
        lowCopCarga: viable ? bandLow(chosen.result.pmpExact, data.step) : null,
        stepCopCarga: data.step,
        publishedAt: now,
      })
      .onConflictDoNothing()
      .returning();
    published += inserted.length;
  }
  return { published, pending };
}
