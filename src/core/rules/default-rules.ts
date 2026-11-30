import type { SignalRule } from "../usecases/detect-signals";
import { detectNewsKeywordMentions } from "./news-keyword-mention";
import { detectTrmDailyMoveSignals } from "./trm-daily-move";

/** The rules of the MVP, adapted to the shared `SignalInputs`. */
export const DEFAULT_SIGNAL_RULES: readonly SignalRule[] = [
  (inputs, _clock, thresholds) =>
    detectTrmDailyMoveSignals({
      records: inputs.trmRecords,
      thresholds,
      fetchedAt: inputs.trmFetchedAt,
    }),
  (inputs, clock) =>
    detectNewsKeywordMentions({ news: inputs.news ?? [], groups: inputs.newsTermGroups ?? [], clock }),
];
