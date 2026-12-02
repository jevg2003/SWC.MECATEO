import type { SourceId } from "@/core/domain/provenance";

export interface SourceInfo {
  name: string;
  attribution: string;
  license: string;
}

/** Display names, attribution and licenses of the sources used by the screens. */
export const SOURCES = {
  trm: {
    name: "TRM",
    attribution: "Superintendencia Financiera de Colombia vía datos.gov.co",
    license: "CC BY-SA 4.0",
  },
} satisfies Record<string, SourceInfo>;

export const SOURCE_NAMES: Record<SourceId, string> = {
  trm: "TRM (datos.gov.co)",
  fnc: "Federación Nacional de Cafeteros",
  "news-rss": "Medios (RSS)",
  "google-news": "Google News",
};
