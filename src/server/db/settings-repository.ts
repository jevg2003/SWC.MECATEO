import { desc, eq, sql } from "drizzle-orm";
import type { Db } from "./client";
import { setting } from "./schema";

export async function latestSetting(db: Db, key: string) {
  const [row] = await db.select().from(setting).where(eq(setting.key, key)).orderBy(desc(setting.validFrom)).limit(1);
  return row ?? null;
}

/** Append-only. clock_timestamp(), not now(): two saves in one transaction must not collide. */
export async function insertSetting(db: Db, key: string, value: unknown, editedBy: string): Promise<void> {
  await db.insert(setting).values({ key, value, editedBy, validFrom: sql`clock_timestamp()` });
}

export async function settingHistory(db: Db, limit: number) {
  return db.select().from(setting).orderBy(desc(setting.validFrom)).limit(limit);
}
