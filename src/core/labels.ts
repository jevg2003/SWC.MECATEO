import type { AlertState } from "./domain/alert";
import type { Dimension, Severity } from "./domain/dimension";
import type { IndicatorId } from "./domain/observation";

/** Fixed display order of the dimensions. */
export const DIMENSION_ORDER: readonly Dimension[] = ["market", "news"];

export const DIMENSION_LABELS: Record<Dimension, string> = {
  market: "Mercado",
  news: "Noticias",
};

export const SEVERITY_LABELS: Record<Severity, string> = {
  info: "Informativa",
  watch: "Vigilar",
  alert: "Alerta",
};

export const ALERT_STATE_LABELS: Record<AlertState, string> = {
  new: "Nuevo",
  reviewed: "Revisado",
  dismissed: "Descartado",
};

export const INDICATOR_LABELS: Record<IndicatorId, string> = {
  trm: "TRM (dólar)",
};
