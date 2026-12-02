import { and, asc, desc, eq } from "drizzle-orm";
import type { AddCompetitorInput, AddPriceInput, Competition } from "@/contracts/competition";
import { AppError } from "@/contracts/shared/errors";
import { addDaysToKey, bogotaDateKey } from "@/core/time/bogota";
import type { Actor } from "../context";
import { companyTypeCodes } from "../db/catalog-repository";
import type { Db } from "../db/client";
import { auditLog, competitor, competitorPrice } from "../db/schema";

/** DEC-08: a price older than this is shown as out of date and does not count as coverage. */
const STALE_DAYS = 7;

const ownCompetitor = (actor: Actor, id: string) => and(eq(competitor.companyId, actor.companyId), eq(competitor.id, id));
const missing = () => new AppError("NOT_FOUND", "El competidor no existe");
const audit = (db: Db, actor: Actor, action: string, id: string, after: object) =>
  db.insert(auditLog).values({ companyId: actor.companyId, actor: actor.email, action, entity: `competitor:${id}`, after });

export async function getCompetition(db: Db, actor: Actor, now = new Date()): Promise<Competition> {
  const competitors = await db.select().from(competitor).where(eq(competitor.companyId, actor.companyId)).orderBy(asc(competitor.name));
  const rows = await db
    .select()
    .from(competitorPrice)
    .where(eq(competitorPrice.companyId, actor.companyId))
    .orderBy(desc(competitorPrice.date), desc(competitorPrice.createdAt));
  const oldest = addDaysToKey(bogotaDateKey(now), -STALE_DAYS);

  // Newest first, so the first row of each (competitor, coffee type, point) is the one in force: a correction is a new entry.
  const latest = new Map<string, (typeof rows)[number]>();
  for (const row of rows) {
    const key = JSON.stringify([row.competitorId, row.coffeeType, row.point]);
    if (!latest.has(key)) latest.set(key, row);
  }
  const list = competitors.map(({ id, name, kind, url, region, active }) => ({
    id,
    name,
    kind,
    url,
    region,
    active,
    prices: [...latest.values()]
      .filter((row) => row.competitorId === id)
      .map(({ date, point, coffeeType: type, price, unit, fr, sourceUrl, confidence, origin, enteredBy }) => ({
        date,
        point,
        coffeeType: type,
        price,
        unit,
        fr,
        sourceUrl,
        confidence,
        origin,
        enteredBy,
        stale: date < oldest,
      })),
  }));
  const active = list.filter((item) => item.active);
  return { coverage: { withData: active.filter((item) => item.prices.some((p) => !p.stale)).length, total: active.length }, competitors: list };
}

/** Writes must run inside a transaction: the change and its audit row go together. */
export async function addCompetitor(db: Db, input: AddCompetitorInput, actor: Actor): Promise<{ id: string }> {
  const [row] = await db.insert(competitor).values({ ...input, companyId: actor.companyId }).onConflictDoNothing().returning({ id: competitor.id });
  if (!row) throw new AppError("CONFLICT", "Ya existe un competidor con ese nombre");
  await audit(db, actor, "competitor.add", row.id, input);
  return row;
}

export async function setCompetitorActive(db: Db, { id, active }: { id: string; active: boolean }, actor: Actor): Promise<{ id: string }> {
  const [row] = await db.update(competitor).set({ active }).where(ownCompetitor(actor, id)).returning({ id: competitor.id });
  if (!row) throw missing();
  await audit(db, actor, active ? "competitor.activate" : "competitor.deactivate", id, { active });
  return row;
}

export async function addPrice(db: Db, input: AddPriceInput, actor: Actor, now = new Date()): Promise<{ id: string }> {
  const [owner] = await db.select({ id: competitor.id }).from(competitor).where(ownCompetitor(actor, input.competitorId));
  if (!owner) throw missing();
  if (input.date > bogotaDateKey(now)) throw new AppError("CONFLICT", "La fecha no puede ser futura");
  if (!(await companyTypeCodes(db, actor.companyId)).has(input.coffeeType)) throw new AppError("CONFLICT", "La empresa no maneja este tipo de café");
  // DEC-08: anyone records what was reported to them; only an Administrator may call it official or published.
  const confidence = actor.role === "ADMIN" ? input.confidence : "reportado";
  const [row] = await db
    .insert(competitorPrice)
    .values({ ...input, confidence, companyId: actor.companyId, origin: "MANUAL", enteredBy: actor.email })
    .returning({ id: competitorPrice.id });
  await audit(db, actor, "competitor.price", input.competitorId, { ...input, confidence });
  return row!;
}
