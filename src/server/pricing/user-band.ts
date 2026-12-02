import { and, desc, eq } from "drizzle-orm";
import type { z } from "zod";
import type { CompanyId } from "@/contracts/shared/company";
import type { bandInput, BandOptions, BandUserOutput } from "@/contracts/pricing";
import { AppError } from "@/contracts/shared/errors";
import { toBand, trafficLight } from "@/core/pricing/band";
import { isStructureComplete } from "@/core/pricing/cost-structure";
import { saleTypeOf } from "@/core/pricing/sale-contract";
import { bogotaDateKey } from "@/core/time/bogota";
import { isBusinessDay, previousBusinessDay } from "@/core/time/business-calendar";
import { companyTypeCodes, listCatalog } from "../db/catalog-repository";
import type { Db } from "../db/client";
import { holiday } from "../db/schema";
import { readSetting } from "../settings/settings";
import { latestContracts, latestCosts } from "./repository";
import { userBand } from "./schema";
import { isAfterPublishTime } from "./snapshot";

export async function bandOptions(db: Db, companyId: CompanyId): Promise<BandOptions> {
  const { coffeeTypes } = await listCatalog(db);
  const { publishedFr } = await readSetting(db, companyId, "pricing.band");
  const handled = await companyTypeCodes(db, companyId);
  return { coffeeTypes: coffeeTypes.filter((t) => t.active && handled.has(t.code)).map(({ code, name }) => ({ code, name })), publishedFr };
}

/** No active contract of the type, or a pending commission, margin or cost. */
async function isPendingSetup(db: Db, companyId: CompanyId, coffeeType: string): Promise<boolean> {
  const contracts = (await latestContracts(db, companyId)).filter((c) => c.value.active && c.value.coffeeType === coffeeType);
  if (contracts.length === 0) return true;
  const costs = await latestCosts(db, companyId);
  return contracts.some((c) => !isStructureComplete(c.value.costs ?? costs.value, saleTypeOf(c.value.formula)));
}

/**
 * The only pricing read a USER reaches. It takes the published row and builds the answer field by
 * field: nothing about contracts, costs or the exact price is selected or returned.
 */
export async function readUserBand(db: Db, companyId: CompanyId, input: z.infer<typeof bandInput>, now: Date): Promise<BandUserOutput> {
  const { publishedFr } = await readSetting(db, companyId, "pricing.band");
  if (!publishedFr.includes(input.fr)) throw new AppError("NOT_FOUND", "Ese factor no está publicado");
  if (!(await companyTypeCodes(db, companyId)).has(input.coffeeType)) throw new AppError("NOT_FOUND", "La empresa no maneja este tipo de café");

  const today = bogotaDateKey(now);
  const none = (status: BandUserOutput["status"], date = today): BandUserOutput => ({ date, status, band: null, light: null });
  const [row] = await db
    .select()
    .from(userBand)
    .where(and(eq(userBand.companyId, companyId), eq(userBand.coffeeType, input.coffeeType), eq(userBand.fr, input.fr)))
    .orderBy(desc(userBand.valueDate))
    .limit(1);

  // Today's published band stays as it is for the rest of the day.
  if (row?.valueDate !== today) {
    if (await isPendingSetup(db, companyId, input.coffeeType)) return none("PENDING_SETUP");
    const holidays = new Set((await db.select({ date: holiday.date }).from(holiday)).map((h) => h.date));
    // Before 17:00, weekends and holidays the last business day's band stands.
    const expected = isBusinessDay(today, holidays) && isAfterPublishTime(now) ? today : previousBusinessDay(today, holidays);
    if (!row || row.valueDate < expected) return none("NO_PRICE_TODAY");
  }
  if (row.status !== "OK" || row.lowCopCarga === null) return none("NOT_VIABLE", row.valueDate);

  return {
    date: row.valueDate,
    status: "OK",
    band: toBand(row.lowCopCarga, row.stepCopCarga),
    light: input.price === undefined ? null : trafficLight(input.price, row.lowCopCarga, row.stepCopCarga),
  };
}
