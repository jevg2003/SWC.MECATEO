// @vitest-environment jsdom
import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useHydrationStore } from "./hydration.store";
import { usePreferencesStore } from "./preferences.store";
import { StoreHydrator } from "./store-hydrator";
import { companyStoreKey, storeKey } from "./store-keys";

describe("StoreHydrator", () => {
  beforeEach(() => {
    window.localStorage.clear();
    usePreferencesStore.getState().reset();
    useHydrationStore.setState({ hasHydrated: false });
  });
  afterEach(cleanup);

  it("restores the saved preferences before raising the hydrated flag", async () => {
    window.localStorage.setItem(storeKey("preferences"), JSON.stringify({ state: { thresholds: { trmDailyMovePct: 4 } }, version: 1 }));
    render(<StoreHydrator />);
    await waitFor(() => expect(useHydrationStore.getState().hasHydrated).toBe(true));
    expect(usePreferencesStore.getState().thresholds.trmDailyMovePct).toBe(4);
  });

  it("loads a company's own data, its news terms as defaults, and lets only the initial one inherit", async () => {
    const old = JSON.stringify({ state: { thresholds: { trmDailyMovePct: 4 } }, version: 1 });
    window.localStorage.setItem(storeKey("preferences"), old);
    const newsTerms = { coffee: ["café del valle"], market: [] };

    const other = render(<StoreHydrator company={{ id: "b", role: "ADMIN", initial: false, newsTerms }} />);
    await waitFor(() => expect(usePreferencesStore.getState().newsTermGroups.coffee).toEqual(["café del valle"]));
    expect(usePreferencesStore.getState().thresholds.trmDailyMovePct).not.toBe(4);
    other.unmount();

    render(<StoreHydrator company={{ id: "a", role: "USER", initial: true, newsTerms }} />);
    await waitFor(() => expect(usePreferencesStore.getState().thresholds.trmDailyMovePct).toBe(4));
    expect(window.localStorage.getItem(companyStoreKey("a", "preferences"))).not.toBeNull();
    expect(window.localStorage.getItem(storeKey("preferences"))).not.toBeNull();
  });
});
