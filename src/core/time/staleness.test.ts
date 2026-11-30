import { describe, expect, it } from "vitest";
import { isDailyQuoteStale, isTrmStale } from "./staleness";

const holidays = new Set(["2026-12-08"]);

describe("staleness (DEC-14), fixed clock", () => {
  it("marks FNC/KC stale when the last business day's value is missing at 18:00 Bogota", () => {
    const monday1759 = new Date("2026-12-07T22:59:00Z");
    const monday1800 = new Date("2026-12-07T23:00:00Z");
    expect(isDailyQuoteStale("2026-12-04", monday1759, holidays)).toBe(false);
    expect(isDailyQuoteStale("2026-12-04", monday1800, holidays)).toBe(true);
    expect(isDailyQuoteStale("2026-12-07", monday1800, holidays)).toBe(false);
  });

  it("does not count a holiday as a business day", () => {
    const holidayEvening = new Date("2026-12-08T23:30:00Z");
    expect(isDailyQuoteStale("2026-12-07", holidayEvening, holidays)).toBe(false);
    const wednesdayEvening = new Date("2026-12-09T23:30:00Z");
    expect(isDailyQuoteStale("2026-12-07", wednesdayEvening, holidays)).toBe(true);
  });

  it("treats a missing value as stale", () => {
    expect(isDailyQuoteStale(null, new Date("2026-12-07T12:00:00Z"), holidays)).toBe(true);
  });

  it("marks the TRM stale when no validity range covers today (Bogota)", () => {
    const sunday = new Date("2026-11-29T15:00:00Z");
    expect(isTrmStale({ validFrom: "2026-11-28", validTo: "2026-11-30" }, sunday)).toBe(false);
    expect(isTrmStale({ validFrom: "2026-11-26", validTo: "2026-11-27" }, sunday)).toBe(true);
    expect(isTrmStale({ validFrom: "2026-11-29", validTo: null }, sunday)).toBe(false);
    expect(isTrmStale(null, sunday)).toBe(true);
    // 23:00 Bogota on the 30th is still the 30th.
    expect(isTrmStale({ validFrom: "2026-11-28", validTo: "2026-11-30" }, new Date("2026-12-01T04:00:00Z"))).toBe(false);
  });
});
