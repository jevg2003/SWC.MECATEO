import type { Dimension, Severity } from "../domain/dimension";
import type { NewsItem } from "../domain/news";
import type { Provenance } from "../domain/provenance";
import type { Signal } from "../domain/signal";

export interface TimelineEvent {
  /** Prefixed by origin: `signal:` or `news:`. */
  id: string;
  /** ISO 8601 instant. */
  at: string;
  dimension: Dimension;
  kind: "signal" | "news";
  title: string;
  detail?: string;
  severity?: Severity;
  /** Link to the original record. */
  url?: string;
  provenance: Provenance[];
}

export interface TimelineInput {
  signals: readonly Signal[];
  news: readonly NewsItem[];
}

/** Events from every dimension, newest first (ties ordered by id). */
export function buildTimeline({ signals, news }: TimelineInput): TimelineEvent[] {
  const events: TimelineEvent[] = [
    ...signals.map((signal): TimelineEvent => ({
      id: `signal:${signal.id}`,
      at: signal.occurredAt,
      dimension: signal.dimension,
      kind: "signal",
      title: signal.title,
      detail: signal.detail,
      severity: signal.severity,
      url: signal.provenance[0]?.url,
      provenance: signal.provenance,
    })),
    ...news.map((item): TimelineEvent => ({
      id: `news:${item.id}`,
      at: item.publishedAt,
      dimension: "news",
      kind: "news",
      title: item.title,
      detail: item.outlet,
      url: item.url,
      provenance: [item.provenance],
    })),
  ];

  return events.sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || a.id.localeCompare(b.id));
}
