import { describe, expect, it } from "vitest";
import { monthlySeasonality } from "./seasonality";

const p = (date: string, value: string) => ({ date, value });

describe("monthlySeasonality", () => {
  it("averages the monthly means of each year and shows N", () => {
    const months = monthlySeasonality([p("2024-03-01", "100"), p("2024-03-02", "200"), p("2025-03-01", "300"), p("2026-03-01", "450")]);
    expect(months).toHaveLength(12);
    expect(months[2]).toEqual({ month: 3, years: 3, days: 4, average: 300, changeYears: 0, changePct: null });
  });

  it("gives no average with fewer than 3 years", () => {
    const months = monthlySeasonality([p("2025-03-01", "300"), p("2026-03-01", "450")]);
    expect(months[2]).toMatchObject({ years: 2, average: null });
    expect(months[0]).toMatchObject({ years: 0, days: 0, average: null });
  });

  it("measures the change against the previous month of the same series, December included", () => {
    const points = [2023, 2024, 2025].flatMap((y) => [p(`${y}-12-01`, "100"), p(`${y + 1}-01-01`, "110")]);
    expect(monthlySeasonality(points)[0]).toMatchObject({ changeYears: 3, changePct: 10 });
  });
});
