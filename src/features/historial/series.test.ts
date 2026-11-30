import { describe, expect, it } from "vitest";
import { dayOffset, gapRanges, monthlyAverages } from "./series";

const point = (date: string, value: string | null, filled = false) => ({ date, value, filled });

describe("history series", () => {
  const points = [point("2026-11-30", "100"), point("2026-12-01", "100"), point("2026-12-02", "999", true), point("2026-12-03", null), point("2026-12-04", null), point("2026-12-07", "200")];

  it("averages per month without filled rows or gaps", () => {
    expect(monthlyAverages(points)).toEqual([
      { month: "2026-11", average: 100, count: 1 },
      { month: "2026-12", average: 150, count: 2 },
    ]);
    expect(monthlyAverages([point("2026-10-01", null), point("2026-10-02", "5", true)])).toEqual([{ month: "2026-10", average: null, count: 0 }]);
  });

  it("groups consecutive missing days", () => {
    expect(gapRanges(points)).toEqual([{ from: "2026-12-03", to: "2026-12-04", days: 2 }]);
  });

  it("places the same calendar day of different years at the same offset", () => {
    expect(dayOffset("2025-03-05", 2025)).toBe(dayOffset("2023-03-05", 2023));
    expect(dayOffset("2026-01-02", 2025) - dayOffset("2025-12-31", 2025)).toBe(2);
  });
});
