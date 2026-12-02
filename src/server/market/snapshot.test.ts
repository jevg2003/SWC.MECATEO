import { describe, expect, it } from "vitest";
import { marketSnapshotOutput } from "@/contracts/shared/market";
import { quote, trmRate } from "../db/schema";
import { hasTestDb, useTestDb } from "../db/test-db";
import { testActor } from "../test-users";
import { getMarketSnapshot } from "./snapshot";

const admin = testActor("admin@x.co", "ADMIN", { isOperator: true });
// Monday 2026-12-07 at 19:00 Bogota: the last closed business day is that Monday.
const now = new Date("2026-12-08T00:00:00Z");

describe.skipIf(!hasTestDb)("market snapshot (Postgres, fixed clock)", () => {
  const { rollback } = useTestDb();

  it("shows today's value, a stale last value and 'sin dato' (null, never 0)", () =>
    rollback(async ({ db }) => {
      await db.delete(quote);
      await db.delete(trmRate);
      await db.insert(quote).values([
        { indicator: "FNC_FR94", valueDate: "2026-12-07", value: "2130000", unit: "COP/carga", source: "manual", enteredBy: "carga@x.co" },
        { indicator: "FNC_FR94", valueDate: "2026-12-04", value: "2000000", unit: "COP/carga", source: "manual", enteredBy: "carga@x.co" },
        { indicator: "KC_CLOSE", valueDate: "2026-12-03", value: "380.5", unit: "USc/lb", source: "manual", enteredBy: "carga@x.co" },
      ]);

      const snapshot = marketSnapshotOutput.parse(await getMarketSnapshot(db, now, admin));
      const byId = Object.fromEntries(snapshot.indicators.map((i) => [i.id, i]));
      expect(byId.FNC_FR94).toMatchObject({ value: "2130000", valueDate: "2026-12-07", enteredBy: "Operador de la plataforma", stale: false });
      expect(byId.KC_CLOSE).toMatchObject({ value: "380.5", valueDate: "2026-12-03", stale: true });
      expect(byId.TRM).toMatchObject({ value: null, valueDate: null, stale: true });
      expect(snapshot.series.FNC_FR94).toEqual([{ date: "2026-12-04", value: "2000000" }, { date: "2026-12-07", value: "2130000" }]);
      expect(snapshot.canLoadDailyPrice).toBe(true);
    }));

  it("marks the TRM fresh when a validity range covers today", () =>
    rollback(async ({ db }) => {
      await db.delete(trmRate);
      await db.insert(trmRate).values({ validFrom: "2026-12-05", validTo: "2026-12-09", value: "3700.10" });
      const snapshot = await getMarketSnapshot(db, now, { ...admin, isOperator: false });
      expect(snapshot.indicators.find((i) => i.id === "TRM")).toMatchObject({ value: "3700.10", validTo: "2026-12-09", stale: false, enteredBy: null });
      expect(snapshot.canLoadDailyPrice).toBe(false);
    }));
});
