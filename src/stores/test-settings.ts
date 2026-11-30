import type { NewsSettings } from "@/core/news/settings";

/** News settings for store tests: one group gates one term with context words, the other gates every term. */
export const TEST_SETTINGS: NewsSettings = {
  newsGroups: {
    coffee: { terms: ["Empresa Ejemplo", "Competidora Uno"], contextTerms: ["Empresa Ejemplo"] },
    market: { terms: ["arabica", "robusta"], contextTerms: "all" },
  },
  colombiaContextWords: ["Colombia", "colombiana", "Medellín"],
  excludeWords: ["fútbol", "horóscopo"],
};
