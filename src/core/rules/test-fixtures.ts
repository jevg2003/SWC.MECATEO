export const fixedClock = (iso: string) => ({ now: () => new Date(iso) });
