import { create } from "zustand";
import { persist, type StateStorage } from "zustand/middleware";
import {
  NEWS_GROUP_IDS,
  NEWS_SETTINGS,
  contextRulesOf,
  deriveNewsGroupDefinitions,
  searchTermsOf,
  type NewsGroupId,
  type NewsSettings,
} from "@/core/news/settings";
import type { Result } from "@/core/domain/result";
import { DEFAULT_THRESHOLDS, type Thresholds } from "@/core/rules/thresholds";
import type { TermGroup } from "@/core/text/match";
import { buildTermGroup } from "@/core/text/term-groups";
import { browserStorage } from "./browser-storage";
import { storeKey } from "./store-keys";

export type NewsTermGroupId = NewsGroupId;

/** The context rules a user can edit for each group. */
export interface NewsContextRules {
  /** A context term counts only if the title also has one of these words. */
  requireAny: string[];
  /** The group ignores a title that has any of these words. */
  excludeAny: string[];
}

export interface PreferencesState {
  thresholds: Thresholds;
  /** Flat list of every group, kept in sync by `setNewsTermGroup`. */
  newsTerms: string[];
  newsTermGroups: Record<NewsTermGroupId, string[]>;
  /** Context words (for the terms that need them) and excluded words of each group. */
  newsContext: Record<NewsTermGroupId, NewsContextRules>;
  setThreshold(key: keyof Thresholds, value: number): Result<number, { message: string }>;
  setNewsTerms(terms: string[]): void;
  setNewsTermGroup(id: NewsTermGroupId, terms: string[]): void;
  setNewsContext(id: NewsTermGroupId, rules: NewsContextRules): void;
  reset(): void;
}

const cleanTerms = (terms: string[]) => [...new Set(terms.map((term) => term.trim()).filter((term) => term.length > 0))];

const byGroup = <T>(build: (id: NewsTermGroupId) => T) => Object.fromEntries(NEWS_GROUP_IDS.map((id) => [id, build(id)])) as Record<NewsTermGroupId, T>;

/** The groups the matcher uses: the saved terms of each group with its saved context and excluded words. Pure. */
export function buildNewsTermGroups(
  state: Pick<PreferencesState, "newsTermGroups" | "newsContext">,
  settings: Pick<NewsSettings, "newsGroups"> = NEWS_SETTINGS,
): TermGroup[] {
  return deriveNewsGroupDefinitions(settings).map((group) =>
    buildTermGroup(
      { ...group, terms: state.newsTermGroups[group.id] ?? group.terms },
      state.newsContext[group.id] ?? { requireAny: [], excludeAny: [] },
    ),
  );
}

/** What the preferences start with: the news settings and the default thresholds. */
export function preferencesDefaults(settings: NewsSettings = NEWS_SETTINGS) {
  const definitions = deriveNewsGroupDefinitions(settings);
  const group = (id: NewsTermGroupId) => definitions.find((definition) => definition.id === id);
  return {
    thresholds: { ...DEFAULT_THRESHOLDS } as Thresholds,
    newsTerms: searchTermsOf(settings),
    newsTermGroups: byGroup((id) => [...(group(id)?.terms ?? [])]),
    newsContext: byGroup((id): NewsContextRules => {
      const definition = group(id);
      return definition ? contextRulesOf(settings, definition) : { requireAny: [], excludeAny: [] };
    }),
  };
}

export interface PreferencesStoreOptions {
  storage?: StateStorage;
  /** Where the defaults come from; read each time they are needed. */
  settings?: () => NewsSettings;
}

let companyNewsSettings: NewsSettings = NEWS_SETTINGS;

/** The active company's search terms become the defaults of the app store; call before rehydrating it. */
export function setCompanyNewsSettings(settings: NewsSettings): void {
  companyNewsSettings = settings;
}

export function createPreferencesStore({ storage, settings = () => companyNewsSettings }: PreferencesStoreOptions = {}) {
  return create<PreferencesState>()(
    persist(
      (set) => ({
        ...preferencesDefaults(settings()),
        setThreshold: (key, value) => {
          if (!Number.isFinite(value) || value <= 0) {
            return { ok: false, error: { message: "El umbral debe ser un número mayor que cero." } };
          }
          set((state) => ({ thresholds: { ...state.thresholds, [key]: value } }));
          return { ok: true, value };
        },
        setNewsTerms: (terms) => set({ newsTerms: cleanTerms(terms) }),
        setNewsTermGroup: (id, terms) =>
          set((state) => {
            const newsTermGroups = { ...state.newsTermGroups, [id]: cleanTerms(terms) };
            return { newsTermGroups, newsTerms: cleanTerms(Object.values(newsTermGroups).flat()) };
          }),
        setNewsContext: (id, rules) =>
          set((state) => ({ newsContext: { ...state.newsContext, [id]: { requireAny: cleanTerms(rules.requireAny), excludeAny: cleanTerms(rules.excludeAny) } } })),
        reset: () => set(preferencesDefaults(settings())),
      }),
      {
        name: storeKey("preferences"),
        version: 1,
        storage: browserStorage(storage),
        skipHydration: true,
        // Starts from the defaults, so anything added later keeps its default when older data is loaded.
        merge: (persisted, current) => {
          const saved = (persisted ?? {}) as Partial<PreferencesState>;
          const defaults = preferencesDefaults(settings());
          return {
            ...current,
            ...defaults,
            ...saved,
            thresholds: { ...defaults.thresholds, ...saved.thresholds },
            newsTermGroups: { ...defaults.newsTermGroups, ...saved.newsTermGroups },
            newsContext: { ...defaults.newsContext, ...saved.newsContext },
          };
        },
        partialize: (state) => ({
          thresholds: state.thresholds,
          newsTerms: state.newsTerms,
          newsTermGroups: state.newsTermGroups,
          newsContext: state.newsContext,
        }),
      },
    ),
  );
}

export const usePreferencesStore = createPreferencesStore();
