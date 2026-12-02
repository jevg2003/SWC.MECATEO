import { describe, expect, it } from "vitest";
import { historyInput, historyOutput } from "@/contracts/history";
import { newsItem, quote, trmRate } from "../db/schema";
import { hasTestDb, useTestDb } from "../db/test-db";
import { getHistory } from "./history";

// Wednesday 2026-12-16, noon Bogota.
const now = new Date("2026-12-16T17:00:00Z");
const fnc = (valueDate: string, value: string, extra: { version?: number; filled?: boolean } = {}) => ({
  indicator: "FNC_FR94" as const,
  valueDate,
  value,
  unit: "COP/carga",
  source: "manual" as const,
  ...extra,
});

describe("history input", () => {
  it("rejects an inverted range and a year comparison longer than a year", () => {
    expect(historyInput.safeParse({ indicator: "TRM", from: "2026-02-01", to: "2026-01-01" }).success).toBe(false);
    expect(historyInput.safeParse({ indicator: "TRM", from: "2024-01-01", to: "2026-01-01", view: "year" }).success).toBe(false);
    expect(historyInput.safeParse({ indicator: "TRM", from: "2024-01-01", to: "2026-01-01" }).success).toBe(true);
  });
});

describe.skipIf(!hasTestDb)("history (Postgres, fixed clock)", () => {
  const { rollback } = useTestDb();

  it("returns the latest version per business day, with gaps as null and the filled flag", () =>
    rollback(async ({ db }) => {
      await db.delete(quote);
      // Friday 4th, Monday 7th and Wednesday 9th; the 8th is a holiday, the 10th has no data.
      await db.insert(quote).values([
        fnc("2026-12-04", "100"),
        fnc("2026-12-04", "110", { version: 2 }),
        fnc("2026-12-07", "120", { filled: true }),
        fnc("2026-12-11", "130"),
      ]);
      const result = historyOutput.parse(await getHistory(db, { indicator: "FNC_FR94", from: "2026-12-04", to: "2026-12-11", view: "range" }, now));
      expect(result.series).toEqual([
        {
          year: 2026,
          points: [
            { date: "2026-12-04", value: "110", filled: false },
            { date: "2026-12-07", value: "120", filled: true },
            { date: "2026-12-09", value: null, filled: false },
            { date: "2026-12-10", value: null, filled: false },
            { date: "2026-12-11", value: "130", filled: false },
          ],
        },
      ]);
    }));

  it("places the coffee headlines of the range on their Bogota day, and none in the year view", () =>
    rollback(async ({ db }) => {
      await db.delete(newsItem);
      const row = (url: string, publishedAt: string, coffee = true) => ({
        url,
        id: url,
        title: url,
        outlet: "Portafolio",
        feedId: "portafolio",
        via: "rss" as const,
        coffee,
        publishedAt: new Date(publishedAt),
        capturedAt: now,
      });
      // 02:00 UTC on the 8th is still the 7th in Bogota.
      await db.insert(newsItem).values([row("https://x.co/a", "2026-12-08T02:00:00Z"), row("https://x.co/other", "2026-12-07T15:00:00Z", false), row("https://x.co/late", "2026-12-12T15:00:00Z")]);
      const input = { indicator: "FNC_FR94", from: "2026-12-04", to: "2026-12-11" } as const;
      expect((await getHistory(db, { ...input, view: "range" }, now)).news).toEqual([{ date: "2026-12-07", title: "https://x.co/a", outlet: "Portafolio", url: "https://x.co/a" }]);
      expect((await getHistory(db, { ...input, view: "year" }, now)).news).toEqual([]);
    }));

  it("overlays the same calendar period, one series per year with data", () =>
    rollback(async ({ db }) => {
      await db.delete(quote);
      await db.insert(quote).values([fnc("2024-12-02", "80"), fnc("2025-12-02", "90"), fnc("2026-12-02", "100")]);
      const result = await getHistory(db, { indicator: "FNC_FR94", from: "2026-12-01", to: "2026-12-04", view: "year" }, now);
      expect(result.series.map((s) => s.year)).toEqual([2026, 2025, 2024]);
      expect(result.series[1]?.points.every((p) => p.date >= "2025-12-01" && p.date <= "2025-12-04")).toBe(true);
      expect(result.series[1]?.points.find((p) => p.date === "2025-12-02")?.value).toBe("90");
    }));

  it("covers each business day of a TRM validity range and does not invent days after it", () =>
    rollback(async ({ db }) => {
      await db.delete(trmRate);
      await db.insert(trmRate).values({ validFrom: "2026-12-05", validTo: "2026-12-09", value: "3700.10" });
      const result = await getHistory(db, { indicator: "TRM", from: "2026-12-07", to: "2026-12-10", view: "range" }, now);
      expect(result.series[0]?.points.map((p) => [p.date, p.value])).toEqual([
        ["2026-12-07", "3700.10"],
        ["2026-12-09", "3700.10"],
        ["2026-12-10", null],
      ]);
    }));

  it("does not report today or later as a gap before the day closes", () =>
    rollback(async ({ db }) => {
      await db.delete(quote);
      const result = await getHistory(db, { indicator: "FNC_FR94", from: "2026-12-14", to: "2026-12-31", view: "range" }, now);
      expect(result.series[0]?.points.map((p) => p.date)).toEqual(["2026-12-14", "2026-12-15"]);
    }));
});
