const number = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 });

/** Plain number in Colombian notation (3.498,46). The unit is shown apart. */
export const formatNumber = (value: number): string => number.format(value);

/** A `YYYY-MM-DD` business date as "30 nov 2026", independent of the browser zone. */
export function formatDay(day: string): string {
  return new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
}
