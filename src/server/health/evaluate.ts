import type { HealthSource, HealthState } from "@/contracts/health";
import { bogotaDateKey } from "@/core/time/bogota";
import { isBusinessDay, previousBusinessDay, type HolidaySet } from "@/core/time/business-calendar";
import { isDailyQuoteStale, isTrmStale, type TrmValidity } from "@/core/time/staleness";

/** What is stored, as dates and instants. No database here: the evaluator is pure. */
export interface HealthFacts {
  fncDate: string | null;
  kcDate: string | null;
  trm: TrmValidity | null;
  newsLastOkAt: Date | null;
  bandDate: string | null;
  /** The FNC capture runs by itself (FEATURE_FNC_PDF). */
  autoCapture: boolean;
}

export interface HealthCheck {
  source: HealthSource;
  state: HealthState;
  message: string;
  expectedOn: string;
  lastOkOn: string | null;
}

const HOUR_MS = 3_600_000;
/** Cron hours of capture.fnc (Bogota). */
const FNC_RUNS = [9, 12, 16];
const BAND_HOUR = 17;
const NEWS_FRESH_HOURS = 18;
const NEWS_LATE_HOURS = 48;

const bogotaHour = (now: Date) => new Date(now.getTime() - 5 * HOUR_MS).getUTCHours();
const clock = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

function fncRetry(now: Date, autoCapture: boolean): string {
  if (!autoCapture) return "Cárguelo a mano en Mercado.";
  const next = FNC_RUNS.find((hour) => hour > bogotaHour(now));
  return next === undefined ? "Se reintenta el próximo día hábil." : `Se reintenta a las ${clock(next)}.`;
}

/** Daily FNC and contract C quote: stale only when the last closed business day has no value (DEC-14). */
function checkFnc(facts: HealthFacts, now: Date, holidays: HolidaySet): HealthCheck {
  const today = bogotaDateKey(now);
  const expectedOn = isBusinessDay(today, holidays) ? today : previousBusinessDay(today, holidays);
  const parts = [
    { name: "el precio de la FNC", date: facts.fncDate },
    { name: "el cierre del contrato C", date: facts.kcDate },
  ];
  const lacking = parts.filter((part) => part.date === null || part.date < expectedOn);
  const lastOkOn = [facts.fncDate, facts.kcDate].filter((d): d is string => d !== null).sort()[0] ?? null;
  if (lacking.length === 0) return { source: "fnc", state: "ok", message: "Precio de la FNC al día.", expectedOn, lastOkOn };
  const missing = lacking.some((part) => isDailyQuoteStale(part.date, now, holidays));
  const what = lacking.map((part) => part.name).join(" y ");
  const message = `Falta ${what} de ${expectedOn === today ? "hoy" : "el último día hábil"}. ${fncRetry(now, facts.autoCapture)}`;
  return { source: "fnc", state: missing ? "missing" : "late", message, expectedOn, lastOkOn };
}

function checkTrm(facts: HealthFacts, now: Date): HealthCheck {
  const today = bogotaDateKey(now);
  const lastOkOn = facts.trm?.validFrom ?? null;
  if (!isTrmStale(facts.trm, now)) return { source: "trm", state: "ok", message: "TRM al día.", expectedOn: today, lastOkOn };
  // The TRM is captured at 07:00; until 09:00 it is only late.
  const state = bogotaHour(now) < 9 && facts.trm !== null ? "late" : "missing";
  return { source: "trm", state, message: "Falta la TRM de hoy. Se reintenta cada 30 minutos.", expectedOn: today, lastOkOn };
}

function checkNews(facts: HealthFacts, now: Date): HealthCheck {
  const today = bogotaDateKey(now);
  const last = facts.newsLastOkAt;
  const lastOkOn = last ? bogotaDateKey(last) : null;
  const hours = last ? (now.getTime() - last.getTime()) / HOUR_MS : Infinity;
  if (hours <= NEWS_FRESH_HOURS) return { source: "news", state: "ok", message: "Noticias al día.", expectedOn: today, lastOkOn };
  const state = hours <= NEWS_LATE_HOURS ? "late" : "missing";
  const message = last ? "Las noticias no se actualizan desde ayer. Se reintenta a las 06:00 y a las 15:00." : "Todavía no se han leído noticias.";
  return { source: "news", state, message, expectedOn: today, lastOkOn };
}

/** The band is published at 17:00 on business days; before that the last business day's band stands. */
function checkBand(facts: HealthFacts, now: Date, holidays: HolidaySet): HealthCheck {
  const today = bogotaDateKey(now);
  const previous = previousBusinessDay(today, holidays);
  const dueToday = isBusinessDay(today, holidays) && bogotaHour(now) >= BAND_HOUR;
  const expectedOn = dueToday ? today : previous;
  const lastOkOn = facts.bandDate;
  if (lastOkOn !== null && lastOkOn >= expectedOn) return { source: "band", state: "ok", message: "Banda de precio publicada.", expectedOn, lastOkOn };
  const state = dueToday && lastOkOn !== null && lastOkOn >= previous ? "late" : "missing";
  const message = dueToday ? "La banda de precio de hoy todavía no se publica. Se reintenta cada 30 minutos." : "No hay banda de precio publicada. Falta completar contratos y costos.";
  return { source: "band", state, message, expectedOn, lastOkOn };
}

/** One check per source, always in the same order. */
export function evaluateHealth(facts: HealthFacts, now: Date, holidays: HolidaySet): HealthCheck[] {
  return [checkFnc(facts, now, holidays), checkTrm(facts, now), checkNews(facts, now), checkBand(facts, now, holidays)];
}
