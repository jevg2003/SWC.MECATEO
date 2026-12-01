"use client";

import { useEffect } from "react";
import type { Role } from "@/core/access/role";
import { newsSettingsOf, type NewsTerms } from "@/core/company/profile";
import { consoleLogger } from "@/infrastructure/logging/console-logger";
import { useAlertsStore } from "./alerts.store";
import { useChatStore } from "./chat.store";
import { bindStoreToCompany } from "./company-scope";
import { hydrateStores } from "./hydrate-stores";
import { useHydrationStore } from "./hydration.store";
import { useOnboardingDraftStore } from "./onboarding-draft.store";
import { setCompanyNewsSettings, usePreferencesStore } from "./preferences.store";
import { useWatchlistStore } from "./watchlist.store";

export interface HydratedCompany {
  id: string;
  role: Role;
  /** Inherits what this browser saved before companies existed. */
  initial: boolean;
  newsTerms: NewsTerms;
}

/**
 * Rehydrates the persisted stores after mount (they use `skipHydration`) and raises `hasHydrated`.
 * With a company, its own data is loaded. Failures are logged and never block the UI.
 */
export function StoreHydrator({ company }: { company?: HydratedCompany }) {
  useEffect(() => {
    let cancelled = false;
    if (company) {
      setCompanyNewsSettings(newsSettingsOf(company.newsTerms));
      const options = { inherit: company.initial };
      bindStoreToCompany(useAlertsStore, company.id, "alerts", options);
      bindStoreToCompany(usePreferencesStore, company.id, "preferences", options);
      bindStoreToCompany(useWatchlistStore, company.id, "watchlist", options);
      bindStoreToCompany(useChatStore, company.id, company.role === "ADMIN" ? "chats-admin" : "chats-user");
    }
    void hydrateStores({
      rehydrate: [
        () => useAlertsStore.persist.rehydrate(),
        () => usePreferencesStore.persist.rehydrate(),
        () => useWatchlistStore.persist.rehydrate(),
        () => useChatStore.persist.rehydrate(),
        () => useOnboardingDraftStore.persist.rehydrate(),
      ],
      logger: consoleLogger,
      hydration: useHydrationStore,
      isCancelled: () => cancelled,
    });
    return () => {
      cancelled = true;
    };
    // The company never changes while mounted: switching reloads the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [company?.id]);

  return null;
}
