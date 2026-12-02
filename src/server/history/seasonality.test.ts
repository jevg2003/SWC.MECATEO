import { describe, expect, it } from "vitest";
import { seasonalityOutput } from "@/contracts/seasonality";
import { quote } from "../db/schema";
import { hasTestDb, useTestDb } from "../db/test-db";
import { getSeasonality } from "./seasonality";

const fnc = (valueDate: string, value: string, extra: { version?: number; filled?: boolean } = {}) => ({ indicator: "FNC_FR94" as const, valueDate, value, unit: "COP/carga", source: "manual" as const, ...extra });

describe.skipIf(!hasTestDb)("seasonality (Postgres)", () => {
  const { rollback } = useTestDb();

  it("uses the latest version, leaves filled rows out and returns the seeded calendars with their source", () =>
    rollback(async ({ db }) => {
      await db.delete(quote);
      await db.insert(quote).values([fnc("2024-03-01", "1"), fnc("2024-03-01", "100", { version: 2 }), fnc("2025-03-03", "200"), fnc("2026-03-02", "300"), fnc("2026-03-03", "900", { filled: true })]);
      const result = seasonalityOutput.parse(await getSeasonality(db, "FNC_FR94", new Date("2026-12-01T12:00:00Z")));
      expect(result.months[2]).toMatchObject({ years: 3, days: 3, average: 200 });
      expect(result.seasons.map((s) => `${s.calendar} ${s.season} ${s.monthStart}-${s.monthEnd}`).sort()).toEqual(["BR helada 6-7", "BR principal 5-9", "CO_A mitaca 3-6", "CO_A principal 9-12", "CO_B mitaca 9-12", "CO_B principal 3-6"]);
      expect(result.seasons.every((s) => s.toValidate && s.sourceUrl.startsWith("https://"))).toBe(true);
    }));
});
