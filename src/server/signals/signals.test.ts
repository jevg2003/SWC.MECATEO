import { eq, ne } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { alertsOutput } from "@/contracts/alerts";
import { addDaysToKey } from "@/core/time/bogota";
import { company, quote } from "../db/schema";
import { insertSetting } from "../db/settings-repository";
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

  it("writes INSUFFICIENT_DATA with a short history for 30 and 60 days and does not duplicate on the same day", () =>
    rollback(async ({ db }) => {
      await setup(db);
      await db.insert(quote).values(fnc("2026-12-04"));
      expect(await evaluateSignals(db, monday)).toBe(2);
      expect(await evaluateSignals(db, monday)).toBe(0);
      const rows = await db.select().from(alert).orderBy(alert.horizonDays);
      expect(rows).toMatchObject([30, 60].map((horizonDays) => ({ horizonDays, valueDate: "2026-12-07", outcome: "NO_SIGNAL", noSignalReason: "INSUFFICIENT_DATA", probability: null })));
      const own = await initialCompanyId(db);
      expect((await listAlerts(db, own, "a@x.co", monday)).current[0]).toMatchObject({
        statement: null,
        backtestText: "Backtest: histórico insuficiente: 1 días.",
        costNote: "Sin costo de guardar configurado.",
      });
      // 2026-12-08 is a holiday in the seeded calendar, so the next business day is the 9th.
      expect(rows[0]?.validUntil).toBe("2026-12-09");
    }));

  it("records what the price did once the horizon of an alert has passed (R-05)", () =>
    rollback(async ({ db }) => {
      await setup(db);
      await db.insert(quote).values(fnc("2026-12-04"));
      await evaluateSignals(db, monday);
      // 30 days after the 4th is 2027-01-03 (Sunday): the 4th is the first published day from there.
      await db.insert(quote).values({ ...fnc("2027-01-04"), value: "2200000" });
      await evaluateSignals(db, new Date("2027-01-05T22:30:00Z"));
      const rows = await db.select().from(alert).where(eq(alert.valueDate, "2026-12-07")).orderBy(alert.horizonDays);
      expect(rows.map((row) => row.observedResult)).toEqual(["SUBIO: 2130000 (2026-12-04) -> 2200000 (2027-01-04)", null]);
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

  it("signals KEEP with 'N de cada M' once a long history passes the backtest, and nothing from rows loaded later", () =>
    rollback(async ({ db }) => {
      const own = await setup(db);
      // 300 days up, 300 days down; day 1999 is 200 days into a rise and falls on Friday 2026-12-04.
      const rows = Array.from({ length: 2000 }, (_, i) => {
        const day = addDaysToKey("2026-12-04", i - 1999);
        const phase = i % 600;
        return { ...fnc(day), value: String(1_000_000 + 1000 * (phase < 300 ? phase : 600 - phase)), fetchedAt: new Date(`${day}T20:00:00Z`) };
      });
      await db.insert(quote).values(rows.map((row) => ({ ...row, fetchedAt: new Date("2026-12-07T23:00:00Z") })));
      await evaluateSignals(db, monday);
      expect((await db.select().from(alert)).map((row) => row.noSignalReason)).toEqual(["STALE_DATA", "STALE_DATA"]);

      await db.delete(alert);
      await db.delete(quote);
      await db.insert(quote).values(rows);
      await evaluateSignals(db, monday);
      const [month] = alertsOutput.parse(await listAlerts(db, own, "a@x.co", monday)).current;
      expect(month).toMatchObject({ horizonDays: 30, outcome: "KEEP", noSignalReason: null });
      expect(month!.statement).toMatch(/^Históricamente, en \d+ de cada \d+ casos parecidos \(del .+ al .+\) el precio subió a 30 días\.$/);
      expect(month!.backtestText).toMatch(/^Backtest .+ \(\d+ casos\): siguiendo esta regla habría ganado .+ COP\/carga/);

      // The company's own neutral zone decides whether the same probability may speak.
      await db.delete(alert);
      await insertSetting(db, own, "alerts.thresholds", { neutralZoneLow: 0, neutralZoneHigh: 1 }, "a@x.co");
      await evaluateSignals(db, monday);
      expect((await db.select().from(alert).orderBy(alert.horizonDays))[0]).toMatchObject({ horizonDays: 30, noSignalReason: "NEUTRAL_ZONE" });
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
