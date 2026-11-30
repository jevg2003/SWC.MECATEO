import { z } from "zod";
import type { TermGroup } from "../text/match";
import { buildTermGroup } from "../text/term-groups";

/**
 * News search settings of the single coffee trading company. Defaults follow decision DEC-09 of
 * `docs/requerimientos-cafe/11-decisiones-resueltas.md`; the user can edit the terms in Configuración.
 */
export const NEWS_GROUP_IDS = ["coffee", "market"] as const;
export type NewsGroupId = (typeof NEWS_GROUP_IDS)[number];

export const NEWS_GROUP_LABELS: Readonly<Record<NewsGroupId, string>> = {
  coffee: "Café en Colombia",
  market: "Mercado internacional",
};

/** Terms that count only with a context word in the title; "all" gates the whole group. */
export type ContextTerms = readonly string[] | "all";

export interface NewsGroupSpec {
  terms: readonly string[];
  contextTerms: ContextTerms;
}

export interface NewsTermGroup extends NewsGroupSpec {
  id: NewsGroupId;
  label: string;
}

export interface NewsSettings {
  newsGroups: Readonly<Record<NewsGroupId, NewsGroupSpec>>;
  /** Words that tie a headline to Colombia, for the terms that need them. */
  colombiaContextWords: readonly string[];
  /** Words of headlines that are never about the business. Applied to every group. */
  excludeWords: readonly string[];
}

/** Words that tie a headline to Colombia. */
export const DEFAULT_COLOMBIA_CONTEXT_WORDS: readonly string[] = [
  "Colombia",
  "colombiana",
  "colombiano",
  "Bogotá",
  "Medellín",
  "Cali",
  "Barranquilla",
  "Latinoamérica",
  "LatAm",
];

/** Words of headlines that are never about the business (sports, horoscopes). */
export const DEFAULT_EXCLUDE_WORDS: readonly string[] = ["fútbol", "futsal", "baloncesto", "horóscopo", "partido", "goles"];

/**
 * Colombian outlets, as they appear in the media feeds and in the `<source>` of Google News items.
 * Items from these come first inside the same term group on the Noticias screen.
 */
export const COLOMBIAN_OUTLETS: readonly string[] = [
  "Portafolio",
  "Portafolio.co",
  "La República",
  "El Tiempo",
  "Valora Analitik",
  "El Colombiano",
  "Agronegocios",
  "Revista Semana",
  "Semana",
  "Caracol Radio",
];

export const NEWS_SETTINGS: NewsSettings = {
  newsGroups: {
    coffee: {
      terms: ["café", "cafetero", "caficultor", "Federación Nacional de Cafeteros", "cosecha cafetera", "mitaca", "roya", "broca", "precio interno"],
      // A generic phrase: it counts only with a Colombian context word (or from a Colombian outlet).
      contextTerms: ["precio interno"],
    },
    market: {
      terms: ["coffee", "arabica", "robusta", "ICE coffee", "Conab", "Brazil frost", "coffee harvest"],
      contextTerms: [],
    },
  },
  colombiaContextWords: DEFAULT_COLOMBIA_CONTEXT_WORDS,
  excludeWords: DEFAULT_EXCLUDE_WORDS,
};

/** Whether some term of the group needs context words. */
export const hasContextTerms = (group: Pick<NewsGroupSpec, "contextTerms">): boolean => group.contextTerms === "all" || group.contextTerms.length > 0;

/** The groups as definitions with their label, in the fixed order. */
export function deriveNewsGroupDefinitions(settings: Pick<NewsSettings, "newsGroups">): NewsTermGroup[] {
  return NEWS_GROUP_IDS.map((id) => ({ id, label: NEWS_GROUP_LABELS[id], ...settings.newsGroups[id] }));
}

/** Context rules of a group: the Colombian context words only where the group needs them, and the shared exclusions. */
export function contextRulesOf(settings: Pick<NewsSettings, "colombiaContextWords" | "excludeWords">, group: Pick<NewsGroupSpec, "contextTerms">) {
  return { requireAny: hasContextTerms(group) ? [...settings.colombiaContextWords] : [], excludeAny: [...settings.excludeWords] };
}

/** The matcher groups of the settings, with their context and exclusion words. Pure. */
export function buildNewsSettingsTermGroups(settings: NewsSettings): TermGroup[] {
  return deriveNewsGroupDefinitions(settings).map((group) => buildTermGroup(group, contextRulesOf(settings, group)));
}

/** Terms trimmed, without empty or repeated ones (ignoring case); the first spelling stays. */
export const uniqueTerms = (terms: readonly string[]) => {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const term of terms) {
    const trimmed = term.trim();
    const key = trimmed.toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
};

/** Every term the news search uses, once. */
export const searchTermsOf = (settings: Pick<NewsSettings, "newsGroups">): string[] =>
  uniqueTerms(NEWS_GROUP_IDS.flatMap((id) => settings.newsGroups[id].terms));

const text = (max: number) => z.string().trim().min(1).max(max);
const termSpecSchema = z.union([text(120), z.object({ term: text(120), requireAny: z.array(text(120)).max(40) })]);

/** A term group as the matcher uses it. The server accepts it from the client, so every size is bounded. */
export const termGroupSchema = z.object({
  id: text(40),
  label: text(80),
  terms: z.array(termSpecSchema).max(40),
  excludeAny: z.array(text(120)).max(40).optional(),
});

/** One search term, context word or excluded word, as the settings forms accept it. */
export const TERM_MAX = 120;
export const TERMS_PER_GROUP_MAX = 40;
export const termSchema = z.string().trim().min(1, "Este dato es obligatorio.").max(TERM_MAX, `Use ${TERM_MAX} caracteres como máximo.`);
export const termList = (maxItems: number = TERMS_PER_GROUP_MAX) => z.array(termSchema).max(maxItems, `Use ${maxItems} términos como máximo.`);
