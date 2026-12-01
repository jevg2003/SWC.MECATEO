import { addDaysToKey, bogotaStartOfDay } from "@/core/time/bogota";

// Walk-forward of DEC-01.5. Pure: same rows, same result. The rule is the simplest one: the "similar cases" of a
// day are past days whose price moved in the same direction over the previous h days.

export const RULE_VERSION = "momentum-v1";
export const ACCEPTANCE = { minEvents: 24, intervalLevel: 0.8, maxCalibrationGap: 0.15, minCasesPerBin: 5 } as const;
export const NEUTRAL_ZONE = [0.4, 0.6] as const;
/** A side of a case may fall on a weekend or holiday: how far the nearest published day may be. */
const TOLERANCE_DAYS = 7;
export const MIN_SIMILAR = 5;
const RESAMPLES = 1000;

export interface PriceRow {
  date: string;
  value: number;
  /** `fetched_at`: nothing is used before the app knew it. */
  knownAt: Date;
}
export interface Counts {
  n: number;
  m: number;
  /** First and last day of the cases counted. */
  from: string;
  to: string;
}
export interface Decision {
  asOf: string;
  p: number;
  baseP: number;
  similar: Counts;
  base: Counts;
}
export interface Forecast extends Decision {
  hit: boolean;
  /** COP/carga gained by storing instead of selling that day, net of the holding cost. */
  gain: number;
}

/** First of the ascending `days` from `day` on, no further than the tolerance; null when none. */
export function firstDayFrom(days: readonly string[], day: string): string | null {
  const found = days.find((candidate) => candidate >= day);
  return found !== undefined && found <= addDaysToKey(day, TOLERANCE_DAYS) ? found : null;
}

/** Latest value per day among the rows known at `instant`, days ascending. */
function knownAt(rows: readonly PriceRow[], instant: Date) {
  const values = new Map<string, PriceRow>();
  for (const row of rows) {
    if (row.knownAt > instant) continue;
    const found = values.get(row.date);
    if (!found || row.knownAt >= found.knownAt) values.set(row.date, row);
  }
  const days = [...values.keys()].sort();
  /** Index of the first day >= `day`. */
  const from = (day: string) => {
    let low = 0;
    let high = days.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (days[mid]! < day) low = mid + 1;
      else high = mid;
    }
    return low;
  };
  const value = (day: string) => values.get(day)!.value;
  const onOrAfter = (day: string) => {
    const found = days[from(day)];
    return found !== undefined && found <= addDaysToKey(day, TOLERANCE_DAYS) ? found : null;
  };
  const onOrBefore = (day: string) => {
    const found = days[from(addDaysToKey(day, 1)) - 1];
    return found !== undefined && found >= addDaysToKey(day, -TOLERANCE_DAYS) ? found : null;
  };
  return { days, has: (day: string) => values.has(day), value, onOrAfter, onOrBefore };
}

/** Keeps cases at least `horizon` days apart, newest first: overlapping windows are not independent cases. */
function counts(cases: readonly { date: string; hit: boolean }[], horizon: number): Counts | null {
  const kept: { date: string; hit: boolean }[] = [];
  for (let i = cases.length - 1; i >= 0; i--) {
    const last = kept.at(-1);
    if (!last || cases[i]!.date <= addDaysToKey(last.date, -horizon)) kept.push(cases[i]!);
  }
  if (kept.length === 0) return null;
  return { n: kept.filter((c) => c.hit).length, m: kept.length, from: kept.at(-1)!.date, to: kept[0]!.date };
}

/**
 * Probability that the price of `asOf` + horizon beats the price of `asOf` plus the holding cost, using only rows
 * known at `instant`. Purge and embargo: a case counts only if it ended `horizon` days before `asOf`.
 */
export function forecastAt(rows: readonly PriceRow[], asOf: string, instant: Date, horizon: number, holdingCost = 0): Decision | null {
  const known = knownAt(rows, instant);
  const rose = (day: string) => {
    const before = known.onOrBefore(addDaysToKey(day, -horizon));
    return before === null ? null : known.value(day) > known.value(before);
  };
  const today = known.has(asOf) ? rose(asOf) : null;
  if (today === null) return null;
  const limit = addDaysToKey(asOf, -horizon);
  const all: { date: string; hit: boolean; similar: boolean }[] = [];
  for (const day of known.days) {
    const target = addDaysToKey(day, horizon);
    if (target > limit) break;
    const end = known.onOrAfter(target);
    if (end === null || end > limit) continue;
    const direction = rose(day);
    if (direction !== null) all.push({ date: day, hit: known.value(end) > known.value(day) * (1 + holdingCost), similar: direction === today });
  }
  const similar = counts(all.filter((c) => c.similar), horizon);
  const base = counts(all, horizon);
  if (!similar || !base) return null;
  return { asOf, p: similar.n / similar.m, baseP: base.n / base.m, similar, base };
}

/**
 * Out-of-sample forecasts on non-overlapping days. Each decides with what was known that day (Bogota).
 * shortcut: every step rebuilds the known series, a few seconds of CPU over years of daily rows; index the dates once when the FNC history is imported.
 */
export function walkForward(rows: readonly PriceRow[], horizon: number, now: Date, holdingCost = 0): Forecast[] {
  const final = knownAt(rows, now);
  const forecasts: Forecast[] = [];
  let next = "";
  for (const day of final.days) {
    if (day < next) continue;
    const end = final.onOrAfter(addDaysToKey(day, horizon));
    if (end === null) continue;
    const close = bogotaStartOfDay(addDaysToKey(day, 1));
    const decision = forecastAt(rows, day, close < now ? close : now, horizon, holdingCost);
    if (!decision || decision.similar.m < MIN_SIMILAR) continue;
    const threshold = final.value(day) * (1 + holdingCost);
    forecasts.push({ ...decision, hit: final.value(end) > threshold, gain: final.value(end) - threshold });
    next = addDaysToKey(day, horizon);
  }
  return forecasts;
}

const skillOf = (items: readonly Forecast[]) => {
  let model = 0;
  let reference = 0;
  for (const { p, baseP, hit } of items) {
    model += (p - Number(hit)) ** 2;
    reference += (baseP - Number(hit)) ** 2;
  }
  return reference === 0 ? 0 : 1 - model / reference;
};

/** Seeded (mulberry32) so a backtest can be repeated exactly. */
function random(seed: number) {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Lower end of the moving-block bootstrap interval of the Brier skill score. */
function skillLowerBound(items: readonly Forecast[]): number {
  if (items.length === 0) return 0;
  const size = Math.max(1, Math.round(Math.cbrt(items.length)));
  const next = random(1);
  const scores = Array.from({ length: RESAMPLES }, () => {
    const sample: Forecast[] = [];
    while (sample.length < items.length) {
      const start = Math.floor(next() * (items.length - size + 1));
      sample.push(...items.slice(start, start + size));
    }
    return skillOf(sample.slice(0, items.length));
  }).sort((a, b) => a - b);
  return scores[Math.floor((RESAMPLES * (1 - ACCEPTANCE.intervalLevel)) / 2)]!;
}

function calibrationGap(items: readonly Forecast[]): number {
  const bins = Map.groupBy(items, ({ p }) => Math.min(9, Math.floor(p * 10 + 1e-9)));
  let worst = 0;
  for (const bin of bins.values()) {
    if (bin.length < ACCEPTANCE.minCasesPerBin) continue;
    const gap = Math.abs(bin.reduce((sum, f) => sum + f.p - Number(f.hit), 0)) / bin.length;
    worst = Math.max(worst, gap);
  }
  return worst;
}

/** The four criteria of DEC-01.5. "Sell today" is worth 0, so the rule's gain must not be negative. */
export function judge(forecasts: readonly Forecast[], neutralHigh: number = NEUTRAL_ZONE[1]) {
  const brierSkill = skillOf(forecasts);
  const ciLow = skillLowerBound(forecasts);
  const maxCalibrationGap = calibrationGap(forecasts);
  const economicCopCarga = Math.round(forecasts.reduce((sum, f) => sum + (f.p > neutralHigh ? f.gain : 0), 0));
  const checks = {
    skill: brierSkill > 0 && ciLow > 0,
    events: forecasts.length >= ACCEPTANCE.minEvents,
    calibration: maxCalibrationGap <= ACCEPTANCE.maxCalibrationGap + 1e-9,
    economic: economicCopCarga >= 0,
  };
  return {
    events: forecasts.length,
    brierSkill,
    ciLow,
    maxCalibrationGap,
    economicCopCarga,
    from: forecasts[0]?.asOf ?? null,
    to: forecasts.at(-1)?.asOf ?? null,
    checks,
    passed: Object.values(checks).every(Boolean),
  };
}
