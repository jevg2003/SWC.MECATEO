import { describe, expect, it } from "vitest";
import { addDaysToKey } from "@/core/time/bogota";
import { forecastAt, judge, walkForward, type Forecast, type PriceRow } from "./backtest";

const H = 30;
const NOW = new Date("2030-01-01T00:00:00Z");
const row = (date: string, value: number, knownAt = `${date}T20:00:00Z`): PriceRow => ({ date, value, knownAt: new Date(knownAt) });
/** Long regimes: 300 days up, 300 days down, so the momentum of the last 30 days predicts the next 30. */
const series = (days: number) => Array.from({ length: days }, (_, i) => row(addDaysToKey("2020-01-01", i), 1_000_000 + 1000 * (i % 600 < 300 ? i % 600 : 600 - (i % 600))));

describe("walk-forward", () => {
  const rows = series(2000);

  it("does not leak: later rows and later corrections never change an earlier decision", () => {
    const t = rows[900]!.date;
    const instant = new Date(`${t}T23:00:00Z`);
    const base = forecastAt(rows.slice(0, 901), t, instant, H);
    expect(base?.similar.m).toBeGreaterThanOrEqual(5);
    const future = rows.slice(901).map((r) => ({ ...r, value: 1 }));
    const lateCorrections = rows.slice(0, 901).map((r) => row(r.date, 5_000_000 - r.value, "2029-01-01T00:00:00Z"));
    expect(forecastAt([...rows.slice(0, 901), ...future, ...lateCorrections], t, instant, H)).toEqual(base);
  });

  it("gives no decision when the history was only loaded afterwards", () => {
    const backfilled = rows.map((r) => ({ ...r, knownAt: new Date("2029-01-01T00:00:00Z") }));
    expect(walkForward(backfilled, H, NOW)).toEqual([]);
  });

  it("purges and embargoes: every case ended at least h days before the decision", () => {
    const t = rows[900]!.date;
    const found = forecastAt(rows, t, NOW, H)!;
    expect(addDaysToKey(found.similar.to, 2 * H) <= t).toBe(true);
    expect(addDaysToKey(found.base.to, 2 * H) <= t).toBe(true);
  });

  it("is deterministic, uses non-overlapping events and approves a predictable series", () => {
    const forecasts = walkForward(rows, H, NOW);
    expect(walkForward([...rows].reverse(), H, NOW)).toEqual(forecasts);
    forecasts.slice(1).forEach((f, i) => expect(f.asOf >= addDaysToKey(forecasts[i]!.asOf, H)).toBe(true));
    expect(judge(forecasts)).toEqual(judge(forecasts));
    expect(judge(forecasts)).toMatchObject({ passed: true });
    expect(judge(forecasts).events).toBeGreaterThanOrEqual(24);
  });
});

/** Perfectly calibrated and skilful: p = 0.9 hits 9 of 10, p = 0.1 hits 1 of 10, base rate one half. */
const good = (count: number): Forecast[] =>
  Array.from({ length: count }, (_, i) => {
    const high = Math.floor(i / 10) % 2 === 0;
    const hit = high ? i % 10 !== 0 : i % 10 === 0;
    const counts = { n: high ? 9 : 1, m: 10, from: "2020-01-01", to: "2020-12-01" };
    return { asOf: addDaysToKey("2021-01-01", i * H), p: high ? 0.9 : 0.1, baseP: 0.5, hit, gain: hit ? 1000 : -1000, similar: counts, base: counts };
  });

describe("the four approval criteria (DEC-01.5)", () => {
  const checks = (forecasts: Forecast[]) => judge(forecasts).checks;

  it("passes when all four hold", () => {
    expect(judge(good(40))).toMatchObject({ passed: true, checks: { skill: true, events: true, calibration: true, economic: true }, economicCopCarga: expect.any(Number) });
  });

  it("a: fails without skill over the historical frequency", () => {
    expect(checks(good(40).map((f) => ({ ...f, baseP: f.p })))).toMatchObject({ skill: false, events: true, calibration: true });
  });

  it("b: fails with fewer than 24 events", () => {
    expect(checks(good(20))).toMatchObject({ events: false, skill: true, economic: true });
    expect(judge(good(20)).passed).toBe(false);
  });

  it("c: fails when a bin misses by more than 15 points", () => {
    expect(checks(good(40).map((f) => ({ ...f, p: f.p > 0.5 ? 0.65 : 0.35 })))).toMatchObject({ calibration: false, skill: true, events: true });
  });

  it("d: fails when following the rule is worse than selling today", () => {
    const losing = good(40).map((f) => ({ ...f, gain: f.hit ? 100 : -5000 }));
    expect(checks(losing)).toEqual({ skill: true, events: true, calibration: true, economic: false });
    expect(judge(losing).economicCopCarga).toBeLessThan(0);
  });
});
