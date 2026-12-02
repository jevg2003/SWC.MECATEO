import type { MarketIndicator, MarketSnapshot, SeriesPoint } from "@/contracts/shared/market";
import { bogotaDateKey } from "@/core/time/bogota";
import { isDailyQuoteStale, isTrmStale } from "@/core/time/staleness";
import type { Actor } from "../context";
import type { Db } from "../db/client";
import { quoteSeries, type Quote } from "../db/quote-repository";
import { holiday } from "../db/schema";
import { readFlags } from "@/infrastructure/flags";
import { authorFor } from "../db/settings-repository";
import { trmForDate, trmSeries } from "../db/trm-repository";
import { TRM_DATASET_URL } from "../sources/trm/datos-gov-co";

const SERIES_POINTS = 90;
const FNC_URL = "https://federaciondecafeteros.org/wp/estadisticas-cafeteras/";

const oldestFirst = (points: SeriesPoint[]) => points.reverse();

/** Where a stored value came from, in words: a person typed it, or the daily capture read it from the FNC sheet. */
const SOURCE_LABELS: Record<Quote["source"], string> = {
  manual: "FNC (ingreso manual)",
  pdf_auto: "FNC (captura automática del PDF diario)",
  fnc_history: "FNC (historial oficial)",
  api_kc: "Bolsa de Nueva York, contrato C (API Ninjas)",
};

function quoteIndicator(
  id: "FNC_FR94" | "KC_CLOSE",
  label: string,
  unit: string,
  source: string,
  latest: Quote | undefined,
  stale: boolean,
  author: (email: string | null) => string | null,
): MarketIndicator {
  return {
    id,
    label,
    unit,
    value: latest?.value ?? null,
    valueDate: latest?.valueDate ?? null,
    validTo: null,
    source: latest ? SOURCE_LABELS[latest.source] : source,
    sourceUrl: FNC_URL,
    enteredBy: author(latest?.enteredBy ?? null),
    stale,
  };
}

/** Read model of /mercado (F1-8): three indicators with provenance and staleness, plus their series. */
export async function getMarketSnapshot(db: Db, now: Date, actor: Actor): Promise<MarketSnapshot> {
  const today = bogotaDateKey(now);
  const [holidays, fnc, kc, trmRanges, trmToday, author] = await Promise.all([
    db.select({ date: holiday.date }).from(holiday),
    quoteSeries(db, "FNC_FR94", SERIES_POINTS),
    quoteSeries(db, "KC_CLOSE", SERIES_POINTS),
    trmSeries(db, SERIES_POINTS),
    trmForDate(db, today),
    authorFor(db, actor.companyId),
  ]);
  const holidaySet = new Set(holidays.map((h) => h.date));
  // Weekend or holiday: the last business value stays on screen with its own date (DEC-15).
  const trm = trmToday ?? trmRanges[0] ?? null;

  return {
    asOf: now.toISOString(),
    canLoadDailyPrice: actor.isOperator,
    autoCapture: readFlags().fncPdf,
    indicators: [
      {
        id: "TRM",
        label: "TRM",
        unit: "COP/USD",
        value: trm?.value ?? null,
        valueDate: trm?.validFrom ?? null,
        validTo: trm?.validTo ?? null,
        source: "Superintendencia Financiera (datos.gov.co)",
        sourceUrl: TRM_DATASET_URL.replace(/\.json$/, ""),
        enteredBy: null,
        stale: isTrmStale(trm, now),
      },
      quoteIndicator("FNC_FR94", "Precio interno FNC FR 94", "COP/carga", "FNC (ingreso manual)", fnc[0], isDailyQuoteStale(fnc[0]?.valueDate ?? null, now, holidaySet), author),
      quoteIndicator("KC_CLOSE", "Cierre contrato C publicado por la FNC", "USc/lb", "FNC (ingreso manual)", kc[0], isDailyQuoteStale(kc[0]?.valueDate ?? null, now, holidaySet), author),
    ],
    series: {
      TRM: oldestFirst(trmRanges.map((r) => ({ date: r.validFrom, value: r.value }))),
      FNC_FR94: oldestFirst(fnc.map((q) => ({ date: q.valueDate, value: q.value }))),
      KC_CLOSE: oldestFirst(kc.map((q) => ({ date: q.valueDate, value: q.value }))),
    },
  };
}
