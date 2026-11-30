import { describe, expect, it } from "vitest";
import type { NewsItem } from "../domain/news";
import { NEWS_KEYWORD_MENTION_RULE_ID, detectNewsKeywordMentions } from "./news-keyword-mention";
import { fixedClock } from "./test-fixtures";

const NOW = "2026-10-20T15:00:00.000Z";
const GROUPS = [
  { id: "coffee", label: "Café en Colombia", terms: ["Empresa Ejemplo", "Competidora Uno"] },
  { id: "other", label: "Otro", terms: ["papel"] },
  { id: "market", label: "Mercado internacional", terms: ["REP envases", "reciclaje"] },
];

function makeNews(id: string, title: string, publishedAt: string, overrides: Partial<NewsItem> = {}): NewsItem {
  return {
    id,
    title,
    url: `https://example.test/${id}`,
    outlet: "Portafolio",
    publishedAt,
    via: "rss",
    matchedTerms: [],
    matches: [],
    provenance: {
      sourceId: "news-rss",
      url: `https://example.test/${id}`,
      fetchedAt: NOW,
      license: "Solo titular y enlace",
      attribution: "Portafolio",
    },
    ...overrides,
  };
}

const run = (news: NewsItem[]) => detectNewsKeywordMentions({ news, groups: GROUPS, clock: fixedClock(NOW) });

describe("news.keyword-mention.v1", () => {
  it("signals a mention of a coffee term as info in the news dimension and shows group and term", () => {
    const [signal] = run([makeNews("a", "Empresa Ejemplo abre planta", "2026-10-19T10:00:00.000Z")]);
    expect(signal).toMatchObject({
      ruleId: NEWS_KEYWORD_MENTION_RULE_ID,
      dimension: "news",
      severity: "info",
      evidence: [{ kind: "news", ref: "a" }],
    });
    expect(signal.ruleText).toContain("Café en Colombia");
    expect(signal.ruleText).toContain("Empresa Ejemplo");
    expect(signal.ruleText).toContain("7 días");
  });

  it("signals the international market group too", () => {
    const [signal] = run([makeNews("r", "Nuevas metas de REP envases", "2026-10-19T10:00:00.000Z")]);
    expect(signal).toMatchObject({ dimension: "news", severity: "info" });
    expect(signal.ruleText).toContain("Mercado internacional");
  });

  it("does not signal matches of a group outside the signal groups", () => {
    expect(run([makeNews("s", "Sube el papel", "2026-10-19T10:00:00.000Z")])).toEqual([]);
  });

  it("includes exactly 7 days ago and excludes 8 days or future dates", () => {
    expect(run([makeNews("a", "Empresa Ejemplo", "2026-10-13T15:00:00.000Z")])).toHaveLength(1);
    expect(run([makeNews("a", "Empresa Ejemplo", "2026-10-13T14:59:59.000Z")])).toEqual([]);
    expect(run([makeNews("a", "Empresa Ejemplo", "2026-10-21T15:00:00.000Z")])).toEqual([]);
  });

  it("emits one signal per matching group and labels Google News items", () => {
    const signals = run([
      makeNews("g", "Empresa Ejemplo y el reciclaje", "2026-10-19T10:00:00.000Z", { via: "google-news" }),
    ]);
    expect(signals.map((s) => s.ruleText.includes("Café en Colombia") || s.ruleText.includes("Mercado internacional"))).toEqual([true, true]);
    expect(signals[0].detail).toContain("vía Google News");
    expect(new Set(signals.map((s) => s.id)).size).toBe(2);
  });

  it("uses the term group of the preferences (an emptied group never matches)", () => {
    const groups = GROUPS.map((g) => (g.id === "coffee" ? { ...g, terms: [] } : g));
    expect(detectNewsKeywordMentions({ news: [makeNews("a", "Empresa Ejemplo", "2026-10-19T10:00:00.000Z")], groups, clock: fixedClock(NOW) })).toEqual([]);
  });

  it("raises nothing for a headline that only shares a generic word with the specific phrases", () => {
    const groups = [
      { id: "coffee", label: "Café en Colombia", terms: ["Empresa Ejemplo"] },
      { id: "market", label: "Mercado internacional", terms: ["economía circular", "aprovechamiento de residuos"] },
    ];
    const news = [
      makeNews("n1", "Vietnam asume el papel de anfitrión de la APEC 2027", "2026-10-19T10:00:00.000Z"),
      makeNews("n2", "Reafirmar el papel de los órganos electos", "2026-10-19T10:00:00.000Z"),
      makeNews("n3", "El aprovechamiento del terreno mejora", "2026-10-19T10:00:00.000Z"),
    ];
    expect(detectNewsKeywordMentions({ news, groups, clock: fixedClock(NOW) })).toEqual([]);
  });

  it("raises no signal for a mention without Colombian context or with an excluded word", () => {
    const groups = [
      { id: "coffee", label: "Café", terms: [{ term: "Empresa Ejemplo", requireAny: ["Colombia"] }], excludeAny: ["fútbol"] },
    ];
    const news = [
      makeNews("es", "Empresa Ejemplo cierra planta en Málaga", "2026-10-19T10:00:00.000Z"),
      makeNews("ball", "Fútbol: Empresa Ejemplo Colombia patrocina", "2026-10-19T10:00:00.000Z"),
      makeNews("co", "Empresa Ejemplo Colombia invierte", "2026-10-19T10:00:00.000Z"),
    ];
    const signals = detectNewsKeywordMentions({ news, groups, clock: fixedClock(NOW) });
    expect(signals.map((signal) => signal.evidence[0].ref)).toEqual(["co"]);
  });
});
