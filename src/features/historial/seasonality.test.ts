import { describe, expect, it } from "vitest";
import { seasonBands } from "./seasonality";
import { dayOffset } from "./series";

const season = { calendar: "CO_A", season: "principal", monthStart: 9, monthEnd: 12, regions: "x", source: "x", sourceUrl: "https://example.co", toValidate: true } as const;

describe("seasonBands", () => {
  it("shades each year of the window, clipped to it", () => {
    expect(seasonBands([season], "2025-11-15", "2026-10-10", 2025)).toEqual([
      { season: "principal", x1: dayOffset("2025-11-15", 2025), x2: dayOffset("2025-12-31", 2025) },
      { season: "principal", x1: dayOffset("2026-09-01", 2025), x2: dayOffset("2026-10-10", 2025) },
    ]);
  });
});
