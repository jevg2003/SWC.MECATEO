import type { Alert } from "../domain/alert";
import type { Signal } from "../domain/signal";
import { fixedClock } from "../rules/test-fixtures";
import type { SignalInputs } from "./detect-signals";

export const NOW = "2026-10-20T15:00:00.000Z"; // Tuesday 2026-10-20 in Bogota
export const clock = fixedClock(NOW);

export const THRESHOLDS = {
  trmDailyMovePct: 1,
  trmDailyAlertPct: 2,
};

export function makeInputs(overrides: Partial<SignalInputs> = {}): SignalInputs {
  return {
    trmRecords: [
      { validFrom: "2026-10-18T00:00:00.000", value: "4000" },
      { validFrom: "2026-10-19T00:00:00.000", value: "3900" }, // -2.5 %: alert
    ],
    trmFetchedAt: NOW,
    ...overrides,
  };
}

export function makeBriefingSignal(id: string, occurredAt: string, overrides: Partial<Signal> = {}): Signal {
  return {
    id,
    ruleId: "test.rule.v1",
    ruleText: "regla de prueba",
    dimension: "market",
    severity: "watch",
    kind: "event",
    title: `Señal ${id}`,
    detail: "Detalle",
    occurredAt,
    evidence: [],
    provenance: [
      {
        sourceId: "trm",
        url: "https://example.test/record",
        fetchedAt: NOW,
        license: "CC BY-SA 4.0",
        attribution: "Fuente de prueba",
      },
    ],
    ...overrides,
  };
}

export function makeAlert(signal: Signal, overrides: Partial<Alert> = {}): Alert {
  return {
    signalId: signal.id,
    state: "new",
    createdAt: signal.occurredAt,
    updatedAt: signal.occurredAt,
    signalSnapshot: signal,
    ...overrides,
  };
}
