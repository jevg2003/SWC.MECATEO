import { describe, expect, it } from "vitest";
import { isBusinessDay, lastClosedBusinessDay, previousBusinessDay } from "./business-calendar";

const holidays = new Set(["2026-12-08", "2026-12-25"]);

describe("business calendar (DEC-15)", () => {
  it("counts Monday to Friday except holidays", () => {
    expect(isBusinessDay("2026-12-07", holidays)).toBe(true); // Monday
    expect(isBusinessDay("2026-12-08", holidays)).toBe(false); // Tuesday, holiday
    expect(isBusinessDay("2026-12-05", holidays)).toBe(false); // Saturday
    expect(isBusinessDay("2026-12-06", holidays)).toBe(false); // Sunday
  });

  it("finds the previous business day skipping weekends and holidays", () => {
    expect(previousBusinessDay("2026-12-09", holidays)).toBe("2026-12-07");
    expect(previousBusinessDay("2026-12-07", holidays)).toBe("2026-12-04");
  });

  it("closes a business day at 18:00 Bogota", () => {
    expect(lastClosedBusinessDay(new Date("2026-12-07T22:59:00Z"), holidays)).toBe("2026-12-04"); // 17:59 Bogota
    expect(lastClosedBusinessDay(new Date("2026-12-07T23:00:00Z"), holidays)).toBe("2026-12-07"); // 18:00 Bogota
    expect(lastClosedBusinessDay(new Date("2026-12-08T23:30:00Z"), holidays)).toBe("2026-12-07"); // holiday evening
    expect(lastClosedBusinessDay(new Date("2026-12-06T15:00:00Z"), holidays)).toBe("2026-12-04"); // Sunday
  });
});
