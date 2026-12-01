import { and, eq, ilike } from "drizzle-orm";
import { bogotaDateKey } from "@/core/time/bogota";
import { companyTypeCodes } from "../../db/catalog-repository";
import type { Db } from "../../db/client";
import { activeCompanyIds } from "../../db/company-repository";
import { auditLog, competitor, competitorPrice } from "../../db/schema";
import { STATS_PAGE } from "./links";

/** The coffee type the sheet prices: pergamino seco at FR 94. */
const COFFEE_TYPE = "pergamino_seco";
const FR = "94";
const COMPETITOR_NAME = "Almacafé / FNC por ciudad";
const MIN_PRICE = 300_000;
const MAX_PRICE = 20_000_000;
/** The sheet lists 16 branches; far fewer means the layout changed and nothing is stored. */
const MIN_BRANCHES = 8;

export interface BranchPrice {
  /** City of the branch, as a person reads it: "Santa Marta". */
  point: string;
  /** COP per carga of 125 kg, FR 94. */
  price: string;
}

const titleCase = (text: string) =>
  text
    .toLowerCase()
    .split(" ")
    .map((word) => (word ? word[0]!.toUpperCase() + word.slice(1) : word))
    .join(" ");

/**
 * The "PRECIOS DE REFERENCIA EN FR 94 PARA ENTREGA EN ALMACAFÉ" table of the daily sheet: one line per branch with
 * the price per carga, per kilo and per arroba. Only the carga is kept. Returns [] when the table is not there, so a
 * sheet without it never stops the main capture.
 */
export function parseAlmacafeBranches(raw: string): BranchPrice[] {
  const start = /SUCURSAL ALMACAF[ÉE]/i.exec(raw);
  if (!start) return [];
  const rest = raw.slice(start.index);
  const end = /DESCUENTOS POR TAZA/i.exec(rest);
  const table = end ? rest.slice(0, end.index) : rest;
  const branches: BranchPrice[] = [];
  const seen = new Set<string>();
  for (const line of table.split(/\r?\n/)) {
    const match = /^\s*([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ ]*?)\s+(\d[\d,]*)\s+(\d[\d,]*)\s+(\d[\d,]*)\s*$/.exec(line);
    if (!match) continue;
    const price = Number(match[2]!.replaceAll(",", ""));
    if (!Number.isFinite(price) || price < MIN_PRICE || price > MAX_PRICE) continue;
    const point = titleCase(match[1]!.trim());
    if (seen.has(point)) continue;
    seen.add(point);
    branches.push({ point, price: String(price) });
  }
  return branches.length >= MIN_BRANCHES ? branches : [];
}

/**
 * Saves the branch prices as the competitor "Almacafé / FNC por ciudad" of every active company, creating the
 * competitor when a company does not have it. A price is stored once per day and city; a different price of the same
 * day is a correction and adds a row (the table is insert-only). History accumulates from the day the capture starts.
 */
export async function saveAlmacafe(db: Db, valueDate: string, branches: BranchPrice[], now = new Date()): Promise<{ companies: number; inserted: number }> {
  if (branches.length === 0 || valueDate > bogotaDateKey(now)) return { companies: 0, inserted: 0 };
  let companies = 0;
  let inserted = 0;
  for (const companyId of await activeCompanyIds(db)) {
    if (!(await companyTypeCodes(db, companyId)).has(COFFEE_TYPE)) continue;
    await db.insert(competitor).values({ companyId, name: COMPETITOR_NAME, kind: "referencia", url: STATS_PAGE }).onConflictDoNothing();
    const [reference] = await db
      .select({ id: competitor.id, active: competitor.active })
      .from(competitor)
      .where(and(eq(competitor.companyId, companyId), ilike(competitor.name, "Almacaf%")))
      .limit(1);
    if (!reference?.active) continue;

    const stored = await db
      .select({ point: competitorPrice.point, price: competitorPrice.price })
      .from(competitorPrice)
      .where(and(eq(competitorPrice.competitorId, reference.id), eq(competitorPrice.date, valueDate), eq(competitorPrice.origin, "AUTO")));
    const latest = new Map(stored.map((row) => [row.point, row.price]));
    const fresh = branches.filter((branch) => Number(latest.get(branch.point) ?? Number.NaN) !== Number(branch.price));
    if (fresh.length === 0) continue;

    await db.insert(competitorPrice).values(
      fresh.map((branch) => ({
        companyId,
        competitorId: reference.id,
        date: valueDate,
        point: branch.point,
        coffeeType: COFFEE_TYPE,
        price: branch.price,
        unit: "CARGA" as const,
        fr: FR,
        sourceUrl: STATS_PAGE,
        confidence: "publicado" as const,
        origin: "AUTO" as const,
        enteredBy: null,
      })),
    );
    await db.insert(auditLog).values({ companyId, actor: "system:fnc", action: "competitor.capture_almacafe", entity: `competitor:${reference.id}`, after: { date: valueDate, branches: fresh.length } });
    companies += 1;
    inserted += fresh.length;
  }
  return { companies, inserted };
}
