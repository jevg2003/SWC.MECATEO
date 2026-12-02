import { create } from "zustand";
import { persist, type StateStorage } from "zustand/middleware";
import type { Alert } from "@/core/domain/alert";
import type { Result } from "@/core/domain/result";
import type { Signal } from "@/core/domain/signal";
import type { Clock } from "@/core/ports/clock";
import { browserStorage } from "./browser-storage";
import { storeKey } from "./store-keys";
import { systemClock } from "./system-clock";

export const MAX_ALERTS = 500;

/**
 * Keeps the list within `MAX_ALERTS` by dropping `dismissed` alerts first, then the oldest
 * `reviewed` ones. `new` alerts are never dropped, so the list may exceed the cap if only
 * `new` alerts remain.
 */
export function pruneAlerts(alerts: Alert[], max: number = MAX_ALERTS): Alert[] {
  let excess = alerts.length - max;
  if (excess <= 0) return alerts;
  const drop = new Set<Alert>();
  for (const state of ["dismissed", "reviewed"] as const) {
    for (const alert of alerts) {
      if (excess === 0) break;
      if (alert.state === state) {
        drop.add(alert);
        excess -= 1;
      }
    }
  }
  return alerts.filter((alert) => !drop.has(alert));
}

export interface AlertError {
  kind: "not_found" | "note_required" | "invalid_transition";
  message: string;
}

export interface AlertsState {
  alerts: Alert[];
  /** Creates a `new` alert from a signal snapshot, or returns the existing one for that signal. */
  createFromSignal(signal: Signal): Alert;
  review(signalId: string, note?: string): Result<Alert, AlertError>;
  /** Dismissing requires a non-empty note. */
  dismiss(signalId: string, note?: string): Result<Alert, AlertError>;
  remove(signalId: string): void;
}

const ALLOWED_TARGETS: Record<Alert["state"], Alert["state"][]> = {
  new: ["reviewed", "dismissed"],
  reviewed: ["dismissed"],
  dismissed: [],
};

export interface AlertsStoreOptions {
  storage?: StateStorage;
  clock?: Clock;
}

export function createAlertsStore({ storage, clock = systemClock }: AlertsStoreOptions = {}) {
  return create<AlertsState>()(
    persist(
      (set, get) => {
        const transition = (signalId: string, target: Alert["state"], note: string | undefined) => {
          const current = get().alerts.find((alert) => alert.signalId === signalId);
          if (!current) return fail("not_found", "No existe un aviso para esa regla.");
          if (!ALLOWED_TARGETS[current.state].includes(target)) {
            return fail("invalid_transition", `No se puede pasar de ${current.state} a ${target}.`);
          }
          const trimmed = note?.trim();
          const updated: Alert = {
            ...current,
            state: target,
            updatedAt: clock.now().toISOString(),
            ...(trimmed ? { note: trimmed } : {}),
          };
          set({ alerts: get().alerts.map((alert) => (alert.signalId === signalId ? updated : alert)) });
          return { ok: true, value: updated } as const;
        };

        return {
          alerts: [],
          createFromSignal: (signal) => {
            const existing = get().alerts.find((alert) => alert.signalId === signal.id);
            if (existing) return existing;
            const now = clock.now().toISOString();
            const alert: Alert = {
              signalId: signal.id,
              state: "new",
              createdAt: now,
              updatedAt: now,
              signalSnapshot: signal,
            };
            set({ alerts: pruneAlerts([...get().alerts, alert]) });
            return alert;
          },
          review: (signalId, note) => transition(signalId, "reviewed", note),
          dismiss: (signalId, note) =>
            note?.trim()
              ? transition(signalId, "dismissed", note)
              : fail("note_required", "Escriba una nota para descartar el aviso."),
          remove: (signalId) => set({ alerts: get().alerts.filter((alert) => alert.signalId !== signalId) }),
        };
      },
      {
        name: storeKey("alerts"),
        version: 1,
        storage: browserStorage(storage),
        skipHydration: true,
        // The whole state comes from the saved data; anything malformed starts empty.
        merge: (persisted, current) => ({
          ...current,
          alerts: Array.isArray((persisted as Partial<AlertsState> | undefined)?.alerts) ? (persisted as AlertsState).alerts : [],
        }),
        partialize: (state) => ({ alerts: state.alerts }),
      },
    ),
  );
}

function fail(kind: AlertError["kind"], message: string) {
  return { ok: false, error: { kind, message } } as const;
}

export const useAlertsStore = createAlertsStore();
