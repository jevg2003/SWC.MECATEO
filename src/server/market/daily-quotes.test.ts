import { and, eq } from "drizzle-orm";
import { PgBoss } from "pg-boss";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { dailyQuotesInput } from "@/contracts/shared/market";
import type { Actor } from "../context";
import type { TxContext } from "../db/client";
import { auditLog, quote } from "../db/schema";
import { hasTestDb, initialCompanyId, useTestDb } from "../db/test-db";
import { testActor } from "../test-users";
import { createQueues, PRICING_SNAPSHOT_QUEUE } from "../jobs/queues";
import { saveSetting } from "../settings/settings";
import { saveDailyQuotes } from "./daily-quotes";

const admin: Actor = testActor("admin@x.co", "ADMIN", { isOperator: true });
// 2001-03-02 is a Friday, 2001-03-03 a Saturday, 2001-03-05 a Monday: far from real data.
const form = (valueDate: string, fncFr94: string, confirm = false) =>
  dailyQuotesInput.parse({ valueDate, fncFr94, kcClose: "380.50", pasilla: "9000", confirm });

const snapshotJobs = async (tx: TxContext, valueDate: string) => {
  const { rows } = await tx.executeSql("select count(*)::int as n from pgboss.job where name = $1 and singleton_key like $2", [PRICING_SNAPSHOT_QUEUE, `snapshot:${valueDate}:%`]);
  return (rows[0] as { n: number }).n;
};

describe.skipIf(!hasTestDb)("saveDailyQuotes (Postgres + pg-boss)", () => {
  const { rollback } = useTestDb();
  let boss: PgBoss;
  beforeAll(async () => {
    boss = new PgBoss(process.env.DATABASE_URL ?? "");
    await boss.start();
    await createQueues(boss);
  });
  afterAll(() => boss.stop({ graceful: false }));

  it("asks to confirm a 6,5 % variation and saves nothing until confirmed", () =>
    rollback(async (tx) => {
      await saveDailyQuotes(tx, boss, form("2001-03-02", "2000000"), admin);
      const first = await saveDailyQuotes(tx, boss, form("2001-03-05", "2130000"), admin);
      expect(first.status).toBe("NEEDS_CONFIRMATION");
      expect(first.status === "NEEDS_CONFIRMATION" && first.warnings.map((w) => w.message).join(" ")).toContain("6,5 %");
      expect(await tx.db.select().from(quote).where(eq(quote.valueDate, "2001-03-05"))).toHaveLength(0);

      const saved = await saveDailyQuotes(tx, boss, form("2001-03-05", "2130000", true), admin);
      expect(saved).toMatchObject({ status: "SAVED", valueDate: "2001-03-05" });
    }));

  it("uses the variation threshold of the market.sources setting", () =>
    rollback(async (tx) => {
      await saveSetting(tx.db, await initialCompanyId(tx.db), { key: "market.sources", value: { mode: "manual", writtenAuthorization: null, variationWarningPct: 10 } }, admin.email);
      await saveDailyQuotes(tx, boss, form("2001-03-02", "2000000"), admin);
      expect((await saveDailyQuotes(tx, boss, form("2001-03-05", "2130000"), admin)).status).toBe("SAVED");
    }));

  it("stores who loaded it and when, audits it and enqueues pricing.snapshot in the same transaction", () =>
    rollback(async (tx) => {
      const before = Date.now();
      await saveDailyQuotes(tx, boss, form("2001-03-05", "2000000"), admin);
      const [row] = await tx.db.select().from(quote).where(and(eq(quote.valueDate, "2001-03-05"), eq(quote.indicator, "FNC_FR94")));
      expect(row).toMatchObject({ enteredBy: "admin@x.co", source: "manual", unit: "COP/carga", value: "2000000", version: 1 });
      expect(row!.fetchedAt.getTime()).toBeGreaterThanOrEqual(before - 60_000);
      expect(await snapshotJobs(tx, "2001-03-05")).toBe(1);
      expect(await tx.db.select().from(auditLog).where(eq(auditLog.entity, "quote:2001-03-05"))).toHaveLength(1);
    }));

  it("creates version 2 when the same day's value is corrected", () =>
    rollback(async (tx) => {
      await saveDailyQuotes(tx, boss, form("2001-03-05", "2000000"), admin);
      const corrected = await saveDailyQuotes(tx, boss, form("2001-03-05", "2010000"), admin);
      expect(corrected.status === "SAVED" && corrected.versions.find((v) => v.indicator === "FNC_FR94")).toEqual({ indicator: "FNC_FR94", version: 2, created: true });
    }));

  it("warns when the value date is a weekend or a holiday", () =>
    rollback(async (tx) => {
      const weekend = await saveDailyQuotes(tx, boss, form("2001-03-03", "2000000"), admin);
      expect(weekend).toMatchObject({ status: "NEEDS_CONFIRMATION", warnings: [{ kind: "NON_BUSINESS_DAY" }] });
      const holiday = await saveDailyQuotes(tx, boss, form("2026-12-08", "2000000"), admin);
      expect(holiday).toMatchObject({ status: "NEEDS_CONFIRMATION", warnings: expect.arrayContaining([expect.objectContaining({ kind: "NON_BUSINESS_DAY" })]) });
    }));
});
