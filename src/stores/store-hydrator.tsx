"use client";

import { useEffect } from "react";
import { consoleLogger } from "@/infrastructure/logging/console-logger";
import { useAlertsStore } from "./alerts.store";
import { hydrateStores } from "./hydrate-stores";
import { useHydrationStore } from "./hydration.store";
import { usePreferencesStore } from "./preferences.store";
import { useWatchlistStore } from "./watchlist.store";

/**
 * Rehydrates the persisted stores after mount (they use `skipHydration`) and raises `hasHydrated`.
 * Failures are logged and never block the UI.
 */
export function StoreHydrator() {
  useEffect(() => {
    let cancelled = false;
    void hydrateStores({
      rehydrate: [() => useAlertsStore.persist.rehydrate(), () => usePreferencesStore.persist.rehydrate(), () => useWatchlistStore.persist.rehydrate()],
      logger: consoleLogger,
      hydration: useHydrationStore,
      isCancelled: () => cancelled,
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
