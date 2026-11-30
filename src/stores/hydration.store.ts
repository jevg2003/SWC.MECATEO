import { create } from "zustand";

export interface HydrationState {
  /** True once the persisted stores were rehydrated (or failed trying) after mount. */
  hasHydrated: boolean;
  markHydrated(): void;
  /** Lowers the flag again (tests and a future reload of the stores). */
  markHydrating(): void;
}

export function createHydrationStore() {
  return create<HydrationState>()((set) => ({
    hasHydrated: false,
    markHydrated: () => set({ hasHydrated: true }),
    markHydrating: () => set({ hasHydrated: false }),
  }));
}

export const useHydrationStore = createHydrationStore();
