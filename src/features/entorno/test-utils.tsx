import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { createContainer, type Container } from "@/app/composition";
import type { SourceId } from "@/core/domain/provenance";
import type { Result, SourceError } from "@/core/domain/result";
import type { SourceAdapter } from "@/core/ports/source-adapter";
import { useAlertsStore } from "@/stores/alerts.store";
import { useHydrationStore } from "@/stores/hydration.store";
import { usePreferencesStore } from "@/stores/preferences.store";
import { useWatchlistStore } from "@/stores/watchlist.store";
import { createFakeClock } from "@/stores/test-utils";
import type { TrmRegistro } from "@/features/trm/types";

export const TEST_NOW = "2026-10-20T15:00:00.000Z";

const disabledNews: Result<never> = {
  ok: false,
  error: { sourceId: "news-rss", kind: "disabled", message: "Fuente desactivada." } satisfies SourceError,
};

export function fakeContainer(overrides: Partial<Container> = {}): Container {
  return {
    ...createContainer({ clock: createFakeClock(TEST_NOW) }),
    // News is switched off in screen tests unless a test overrides it: no network.
    news: fakeAdapter("news-rss", async () => disabledNews) as Container["news"],
    ...overrides,
  };
}

/** An adapter whose `fetch` is the given function, for any source. */
export const fakeAdapter = <Q, T>(sourceId: SourceId, fetch: SourceAdapter<Q, T>["fetch"]): SourceAdapter<Q, T> => ({
  sourceId,
  fetch,
});

export const trmRecord = (day: string, value: string): TrmRegistro => ({
  valor: value,
  unidad: "COP",
  vigenciadesde: `${day}T00:00:00.000`,
  vigenciahasta: `${day}T00:00:00.000`,
});

/** Resets the stores and marks them hydrated, as the app does after mount. */
export function resetStores({ hydrated = true }: { hydrated?: boolean } = {}) {
  useAlertsStore.setState({ alerts: [] });
  usePreferencesStore.getState().reset();
  useWatchlistStore.setState({
    indicators: ["trm"],
    onlyFollowed: false,
  });
  useHydrationStore.setState({ hasHydrated: hydrated });
}

export function renderWithQuery(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

// jsdom has no matchMedia; the ReUI date selector reads it through `useIsMobile`.
if (typeof window !== "undefined" && !window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
}
