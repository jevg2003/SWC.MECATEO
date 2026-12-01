import { describe, expect, it } from "vitest";
import { NEWS_GROUP_IDS, searchTermsOf } from "@/core/news/settings";
import { buildNewsTermGroups, createPreferencesStore } from "./preferences.store";
import { storeKey } from "./store-keys";
import { createMemoryStorage } from "./test-utils";
import { TEST_SETTINGS } from "./test-settings";

const KEY = storeKey("preferences");

const setup = (storage = createMemoryStorage()) => ({
  storage,
  create: () => createPreferencesStore({ storage, settings: () => TEST_SETTINGS }),
});

describe("preferences news term groups", () => {
  it("starts with the groups of the news settings", () => {
    const state = setup().create().getState();
    expect(Object.keys(state.newsTermGroups)).toEqual([...NEWS_GROUP_IDS]);
    expect(state.newsTermGroups.coffee).toEqual(TEST_SETTINGS.newsGroups.coffee.terms);
    expect(state.newsTerms).toEqual(searchTermsOf(TEST_SETTINGS));
  });

  it("edits one group and keeps the flat list in sync, without duplicates", () => {
    const store = setup().create();
    store.getState().setNewsTermGroup("market", [" robusta ", "conab", "conab", ""]);

    expect(store.getState().newsTermGroups.market).toEqual(["robusta", "conab"]);
    expect(store.getState().newsTerms).toContain("conab");
    expect(store.getState().newsTerms).not.toContain("arabica");
  });

  it("restores the groups on reset and persists edits", async () => {
    const { create } = setup();
    create().getState().setNewsTermGroup("market", ["helada en Brasil"]);

    const fresh = create();
    await fresh.persist.rehydrate();
    expect(fresh.getState().newsTermGroups.market).toEqual(["helada en Brasil"]);

    fresh.getState().reset();
    expect(fresh.getState().newsTermGroups.market).toEqual(TEST_SETTINGS.newsGroups.market.terms);
  });

  it("keeps the default groups when saved data has none", async () => {
    const { create } = setup(createMemoryStorage({ [KEY]: JSON.stringify({ state: { thresholds: { trmDailyMovePct: 1.5 }, newsTerms: ["a"] }, version: 1 }) }));
    const store = create();
    await store.persist.rehydrate();
    expect(store.getState().newsTermGroups.coffee.length).toBeGreaterThan(0);
    expect(store.getState().thresholds.trmDailyMovePct).toBe(1.5);
  });
});

describe("preferences news context rules", () => {
  it("starts with the context and exclusion words of the settings", () => {
    const { newsContext } = setup().create().getState();
    expect(newsContext.coffee.requireAny).toEqual(TEST_SETTINGS.colombiaContextWords);
    expect(newsContext.market.requireAny).toEqual(TEST_SETTINGS.colombiaContextWords);
    for (const id of NEWS_GROUP_IDS) expect(newsContext[id].excludeAny).toEqual(TEST_SETTINGS.excludeWords);
  });

  it("gives data saved before the context rules existed the default rules, keeping its terms", async () => {
    const { create } = setup(createMemoryStorage({ [KEY]: JSON.stringify({ state: { newsTermGroups: { market: ["robusta"] } }, version: 1 }) }));
    const store = create();
    await store.persist.rehydrate();
    expect(store.getState().newsContext.market.requireAny).toContain("Colombia");
    expect(store.getState().newsTermGroups.market).toEqual(["robusta"]);
  });

  it("edits one group's words, cleaned and without duplicates, and persists them", async () => {
    const { create } = setup();
    create().getState().setNewsContext("coffee", { requireAny: [" Colombia ", "Colombia", ""], excludeAny: ["fútbol"] });
    const fresh = create();
    await fresh.persist.rehydrate();
    expect(fresh.getState().newsContext.coffee).toEqual({ requireAny: ["Colombia"], excludeAny: ["fútbol"] });
    expect(fresh.getState().newsContext.market.excludeAny.length).toBeGreaterThan(0);
  });

  it("builds the matcher groups from the saved terms and words", () => {
    const store = setup().create();
    store.getState().setNewsContext("coffee", { requireAny: ["Medellín"], excludeAny: ["fútbol"] });
    const [coffee] = buildNewsTermGroups(store.getState(), TEST_SETTINGS);
    expect(coffee.excludeAny).toEqual(["fútbol"]);
    expect(coffee.terms).toContainEqual({ term: "Empresa Ejemplo", requireAny: ["Medellín"] });
    expect(coffee.terms).toContain("Competidora Uno");
  });

  it("restores the default words on reset", () => {
    const store = setup().create();
    store.getState().setNewsContext("market", { requireAny: [], excludeAny: [] });
    store.getState().reset();
    expect(store.getState().newsContext.market.requireAny).toContain("Colombia");
  });
});
