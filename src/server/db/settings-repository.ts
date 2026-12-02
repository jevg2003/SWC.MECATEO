import { and, desc, eq, lte, sql } from "drizzle-orm";
import type { CompanyId } from "@/contracts/shared/company";
import type { Db } from "./client";
import { companyMember, companySetting, setting } from "./schema";

/** Market data sources are one for everybody; every other key belongs to a company. */
export const GLOBAL_KEYS: readonly string[] = ["market.sources"];

async function newestSetting(db: Db, companyId: CompanyId, key: string, until?: Date) {
  const global = GLOBAL_KEYS.includes(key);
  const table = global ? setting : companySetting;
  const [row] = await db
    .select({ value: table.value })
    .from(table)
    .where(and(eq(table.key, key), global ? undefined : eq(companySetting.companyId, companyId), until && lte(table.validFrom, until)))
    .orderBy(desc(table.validFrom))
    .limit(1);
  return row ?? null;
}

export const latestSetting = (db: Db, companyId: CompanyId, key: string) => newestSetting(db, companyId, key);

/** The newest stored value of a setting that was already in force before `instant`. */
export const settingInForce = async (db: Db, companyId: CompanyId, key: string, instant: Date): Promise<unknown> =>
  (await newestSetting(db, companyId, key, instant))?.value;

/** Append-only. clock_timestamp(), not now(): two saves in one transaction must not collide. */
export async function insertSetting(db: Db, companyId: CompanyId, key: string, value: unknown, editedBy: string): Promise<void> {
  const row = { key, value, editedBy, validFrom: sql`clock_timestamp()` };
  if (GLOBAL_KEYS.includes(key)) await db.insert(setting).values(row);
  else await db.insert(companySetting).values({ ...row, companyId });
}

/** Shared data is shown to every company; the email of its author only to the author's own company. */
export async function authorFor(db: Db, companyId: CompanyId): Promise<(email: string | null) => string | null> {
  const members = await db.select({ email: companyMember.email }).from(companyMember).where(eq(companyMember.companyId, companyId));
  const emails = new Set(members.map((m) => m.email.toLowerCase()));
  return (email) => (email === null || emails.has(email.toLowerCase()) ? email : "Operador de la plataforma");
}

/** Newest first: the company's own changes plus the global ones. */
export async function settingHistory(db: Db, companyId: CompanyId, limit: number) {
  const own = await db
    .select({ key: companySetting.key, value: companySetting.value, editedBy: companySetting.editedBy, validFrom: companySetting.validFrom })
    .from(companySetting)
    .where(eq(companySetting.companyId, companyId))
    .orderBy(desc(companySetting.validFrom))
    .limit(limit);
  const global = await db.select().from(setting).orderBy(desc(setting.validFrom)).limit(limit);
  const author = await authorFor(db, companyId);
  const shared = global.map(({ key, value, editedBy, validFrom }) => ({ key, value, editedBy: author(editedBy), validFrom }));
  return [...own, ...shared].sort((a, b) => b.validFrom.getTime() - a.validFrom.getTime()).slice(0, limit);
}
