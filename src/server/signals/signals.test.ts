import { ne } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { alertsOutput } from "@/contracts/alerts";
import { company, quote } from "../db/schema";
import type { Db } from "../db/client";
import { hasTestDb, initialCompanyId, useTestDb } from "../db/test-db";
import { listAlerts, markSeen } from "./alerts";
import { evaluateSignals } from "./evaluate";
import { alert } from "./schema";

// Monday 2026-12-07 17:30 Bogota: FNC is fresh when it has the previous business day (Friday 4th).
const monday = new Date("2026-12-07T22:30:00Z");
const tuesday = new Date("2026-12-08T22:30:00Z");

/** One active company, the initial one, so the job's counts are exact. */
async function setup(db: Db) {
  await db.delete(alert);
  await db.delete(quote);
  const id = await initialCompanyId(db);
  await db.update(company).set({ archivedAt: new Date() }).where(ne(company.id, id));
  return id;
}

const fnc = (valueDate: string) => ({ indicator: "FNC_FR94" as const, valueDate, value: "2130000", unit: "COP/carga", source: "manual" as const });

describe.skipIf(!hasTestDb)("signals (Postgres, fixed clock)", () => {
  const { rollback } = useTestDb();

  it("writes NO_BACKTEST_APPROVED for 30 and 60 days and does not duplicate on the same day", () =>
    rollback(async ({ db }) => {
      await setup(db);
      await db.insert(quote).values(fnc("2026-12-04"));
      expect(await evaluateSignals(db, monday)).toBe(2);
      expect(await evaluateSignals(db, monday)).toBe(0);
      const rows = await db.select().from(alert).orderBy(alert.horizonDays);
      expect(rows).toMatchObject([30, 60].map((horizonDays) => ({ horizonDays, valueDate: "2026-12-07", outcome: "NO_SIGNAL", noSignalReason: "NO_BACKTEST_APPROVED", probability: null })));
      // 2026-12-08 is a holiday in the seeded calendar, so the next business day is the 9th.
      expect(rows[0]?.validUntil).toBe("2026-12-09");
    }));

  it("writes STALE_DATA when FNC misses the last closed business day, or has no data", () =>
    rollback(async ({ db }) => {
      await setup(db);
      await evaluateSignals(db, monday);
      await db.insert(quote).values(fnc("2026-12-03"));
      await evaluateSignals(db, tuesday);
      const rows = await db.select().from(alert);
      expect(rows.map((r) => r.noSignalReason)).toEqual(Array(4).fill("STALE_DATA"));
    }));

  it("splits current and expired, and 'seen' lowers the count only for that user", () =>
    rollback(async ({ db }) => {
      const own = await setup(db);
      await evaluateSignals(db, new Date("2026-12-01T22:30:00Z"));
      await evaluateSignals(db, monday);
      const before = alertsOutput.parse(await listAlerts(db, own, "a@x.co", monday));
      expect(before.current.map((a) => a.horizonDays)).toEqual([30, 60]);
      expect(before.history.map((a) => a.valueDate)).toEqual(["2026-12-01", "2026-12-01"]);
      expect(before.newCount).toBe(2);

      const id = before.current[0]!.id;
      await markSeen(db, own, "a@x.co", id);
      await markSeen(db, own, "a@x.co", id);
      expect((await listAlerts(db, own, "a@x.co", monday)).newCount).toBe(1);
      expect((await listAlerts(db, own, "b@x.co", monday)).newCount).toBe(2);
      await expect(markSeen(db, own, "a@x.co", "00000000-0000-4000-8000-000000000000")).rejects.toMatchObject({ code: "NOT_FOUND" });
    }));
});
