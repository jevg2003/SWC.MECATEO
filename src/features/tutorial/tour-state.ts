/** What a person has already seen, per company, in this browser. A failure to read or write it never breaks the app. */
const KEY = (companyId: string) => `swc:tour:v1:${companyId}`;

export interface TourState {
  /** Tutorials the person started (a screen id, or `completo`). */
  seen: string[];
  /** The welcome card was answered with "Ahora no" or a tutorial was started. */
  welcomeDone: boolean;
}

const EMPTY: TourState = { seen: [], welcomeDone: false };

export function readTourState(companyId: string): TourState {
  try {
    const raw = window.localStorage.getItem(KEY(companyId));
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<TourState>;
    return { seen: Array.isArray(parsed.seen) ? parsed.seen.filter((item): item is string => typeof item === "string") : [], welcomeDone: parsed.welcomeDone === true };
  } catch {
    return EMPTY;
  }
}

function write(companyId: string, state: TourState) {
  try {
    window.localStorage.setItem(KEY(companyId), JSON.stringify(state));
  } catch {
    // Private mode or a full disk: the tutorial still works, it only forgets.
  }
}

/** Starting any tutorial also settles the welcome card: nobody is asked twice. */
export function markSeen(companyId: string, id: string): void {
  const state = readTourState(companyId);
  write(companyId, { seen: state.seen.includes(id) ? state.seen : [...state.seen, id], welcomeDone: true });
}

export function dismissWelcome(companyId: string): void {
  write(companyId, { ...readTourState(companyId), welcomeDone: true });
}
