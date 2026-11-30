// @vitest-environment jsdom
import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useHydrationStore } from "./hydration.store";
import { usePreferencesStore } from "./preferences.store";
import { StoreHydrator } from "./store-hydrator";
import { storeKey } from "./store-keys";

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
});
