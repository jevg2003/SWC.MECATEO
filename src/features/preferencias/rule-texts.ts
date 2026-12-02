import { buildTrmDaySignal } from "@/core/rules/trm-daily-move";
import type { Thresholds } from "@/core/rules/thresholds";

export interface RuleText {
  id: string;
  title: string;
  text: string;
}

/**
 * The rule wording with the active thresholds. It is read from the rules themselves (the text of the
 * signal they build for a throwaway probe), so this screen can never drift from them.
 */
export function activeRuleTexts(thresholds: Thresholds): RuleText[] {
  return [
    {
      id: "trm.daily-move.v1",
      title: "Movimiento diario de la TRM",
      text: `${buildTrmDaySignal({ date: "2026-01-01", thresholdPct: thresholds.trmDailyMovePct, fetchedAt: "2026-01-01T00:00:00.000Z" }).ruleText}. Alerta desde ${thresholds.trmDailyAlertPct}%.`,
    },
  ];
}
