/** Closed list of the data sources of the app. */
export const SOURCE_IDS = ["trm", "fnc", "news-rss", "google-news"] as const;
export type SourceId = (typeof SOURCE_IDS)[number];

export interface Provenance {
  sourceId: SourceId;
  url: string;
  /** ISO 8601, UTC. */
  fetchedAt: string;
  /** For example "CC BY-SA 4.0". */
  license: string;
  /** For example "Superfinanciera via datos.gov.co". */
  attribution: string;
}
