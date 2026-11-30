import type { IndicatorId } from "../domain/observation";
import type { Signal } from "../domain/signal";
import type { Watchlist } from "../domain/watchlist";

/** What an item is about: an indicator. */
export interface WatchSubject {
  indicatorId?: IndicatorId;
}

/** Rule-id prefix to the indicator it reads. */
const INDICATOR_BY_RULE_PREFIX: readonly (readonly [string, IndicatorId])[] = [["trm.", "trm"]];

/** The subject of a signal: the indicator its rule reads. */
export function signalSubject(signal: Signal): WatchSubject {
  const indicator = INDICATOR_BY_RULE_PREFIX.find(([prefix]) => signal.ruleId.startsWith(prefix));
  return indicator ? { indicatorId: indicator[1] } : {};
}

/** True when the subject is a followed indicator. */
export function isFollowed(subject: WatchSubject, watchlist: Watchlist): boolean {
  return subject.indicatorId !== undefined && watchlist.indicators.includes(subject.indicatorId);
}
