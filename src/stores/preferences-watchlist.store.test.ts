import { describe, expect, it } from "vitest";
import { NEWS_SETTINGS, searchTermsOf } from "@/core/news/settings";
import { DEFAULT_THRESHOLDS } from "@/core/rules/thresholds";
import { createPreferencesStore } from "./preferences.store";
import { storeKey } from "./store-keys";
import { createMemoryStorage } from "./test-utils";
import { TEST_SETTINGS } from "./test-settings";
import { createWatchlistStore } from "./watchlist.store";

describe("watchlist store", () => {
  it("follows the TRM by default", () => {
    const store = createWatchlistStore({ storage: createMemoryStorage() });
    expect(store.getState().indicators).toEqual(["trm"]);
  });

  it("toggles indicators", () => {
    const store = createWatchlistStore({ storage: createMemoryStorage() });
    store.getState().toggleIndicator("trm");
    expect(store.getState().indicators).not.toContain("trm");
    store.getState().toggleIndicator("trm");
    expect(store.getState().indicators).toContain("trm");
  });

  it("keeps the 'only my follows' filter off by default, toggles it and persists it", async () => {
    const storage = createMemoryStorage();
    const store = createWatchlistStore({ storage });
    expect(store.getState().onlyFollowed).toBe(false);
    store.getState().setOnlyFollowed(true);
    expect(store.getState().onlyFollowed).toBe(true);

    const fresh = createWatchlistStore({ storage });
    await fresh.persist.rehydrate();
    expect(fresh.getState().onlyFollowed).toBe(true);
  });

  it("persists under one versioned key", async () => {
    const storage = createMemoryStorage();
    createWatchlistStore({ storage }).getState().toggleIndicator("trm");
    expect([...storage.data.keys()]).toEqual([storeKey("watchlist")]);
    const fresh = createWatchlistStore({ storage });
    await fresh.persist.rehydrate();
    expect(fresh.getState().indicators).toEqual([]);
  });
});

describe("preferences store", () => {
  it("starts from the default news settings and thresholds", () => {
    const state = createPreferencesStore({ storage: createMemoryStorage() }).getState();
    expect(state.thresholds).toEqual(DEFAULT_THRESHOLDS);
    expect(state.newsTerms).toEqual(searchTermsOf(NEWS_SETTINGS));
  });

  it("updates a threshold and rejects invalid values", () => {
    const store = createPreferencesStore({ storage: createMemoryStorage() });
    expect(store.getState().setThreshold("trmDailyMovePct", 2).ok).toBe(true);
    expect(store.getState().thresholds.trmDailyMovePct).toBe(2);
    for (const value of [0, -1, Number.NaN, Infinity]) {
      expect(store.getState().setThreshold("trmDailyMovePct", value).ok).toBe(false);
    }
    expect(store.getState().thresholds.trmDailyMovePct).toBe(2);
  });

  it("normalizes news terms", () => {
    const store = createPreferencesStore({ storage: createMemoryStorage() });
    store.getState().setNewsTerms([" café ", "", "café", "roya"]);
    expect(store.getState().newsTerms).toEqual(["café", "roya"]);
  });

  it("resets to the defaults and persists under one versioned key", async () => {
    const storage = createMemoryStorage();
    const store = createPreferencesStore({ storage, settings: () => TEST_SETTINGS });
    store.getState().setThreshold("trmDailyMovePct", 3);
    expect(storage.data.has(storeKey("preferences"))).toBe(true);
    const fresh = createPreferencesStore({ storage, settings: () => TEST_SETTINGS });
    await fresh.persist.rehydrate();
    expect(fresh.getState().thresholds.trmDailyMovePct).toBe(3);
    fresh.getState().reset();
    expect(fresh.getState().thresholds).toEqual(DEFAULT_THRESHOLDS);
  });
});

describe("preferences store merge of thresholds", () => {
  it("fills thresholds added after the data was saved with the defaults", async () => {
    const saved = { state: { thresholds: { trmDailyMovePct: 3 }, newsTerms: ["x"] }, version: 1 };
    const storage = createMemoryStorage({ [storeKey("preferences")]: JSON.stringify(saved) });
    const store = createPreferencesStore({ storage });
    await store.persist.rehydrate();
    expect(store.getState().thresholds).toEqual({ ...DEFAULT_THRESHOLDS, trmDailyMovePct: 3 });
  });
});
