import { create } from "zustand";
import { persist, type StateStorage } from "zustand/middleware";
import type { IndicatorId } from "@/core/domain/observation";
import type { Watchlist } from "@/core/domain/watchlist";
import { browserStorage } from "./browser-storage";
import { storeKey } from "./store-keys";

export interface WatchlistState extends Watchlist {
  toggleIndicator(indicator: IndicatorId): void;
  /** Radar and timeline show only what is on the watchlist. */
  onlyFollowed: boolean;
  setOnlyFollowed(value: boolean): void;
}

const toggle = <T>(list: T[], item: T) => (list.includes(item) ? list.filter((value) => value !== item) : [...list, item]);

/** Follows the TRM by default. */
export function watchlistDefaults() {
  return {
    indicators: ["trm"] as IndicatorId[],
    onlyFollowed: false,
  };
}

export interface WatchlistStoreOptions {
  storage?: StateStorage;
}

export function createWatchlistStore({ storage }: WatchlistStoreOptions = {}) {
  return create<WatchlistState>()(
    persist(
      (set) => ({
        ...watchlistDefaults(),
        toggleIndicator: (indicator) => set((state) => ({ indicators: toggle(state.indicators, indicator) })),
        setOnlyFollowed: (onlyFollowed) => set({ onlyFollowed }),
      }),
      {
        name: storeKey("watchlist"),
        version: 1,
        storage: browserStorage(storage),
        skipHydration: true,
        merge: (persisted, current) => ({ ...current, ...watchlistDefaults(), ...((persisted ?? {}) as Partial<WatchlistState>) }),
        partialize: (state) => ({
          indicators: state.indicators,
          onlyFollowed: state.onlyFollowed,
        }),
      },
    ),
  );
}

export const useWatchlistStore = createWatchlistStore();
