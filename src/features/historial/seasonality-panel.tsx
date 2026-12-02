import type { HarvestSeason, Seasonality } from "@/contracts/seasonality";
import { formatNumber } from "@/features/mercado/format";
import { CALENDARS, monthName, SEASON_COLORS, SEASONS } from "./seasonality";

const INSUFFICIENT = "muestra insuficiente";

/** What is shaded on the chart, with its source. Text, so it does not depend on colour. */
export function HarvestLegend({ seasons }: { seasons: HarvestSeason[] }) {
  return (
    <ul className="flex flex-col gap-1 text-xs text-muted-foreground">
      {seasons.map((row) => (
        <li key={`${row.calendar}:${row.season}`}>
          <span aria-hidden className="mr-1 inline-block size-3 rounded-sm align-middle" style={{ background: SEASON_COLORS[row.season], opacity: 0.4 }} />
          {CALENDARS[row.calendar]}, {SEASONS[row.season].toLowerCase()}: {monthName(row.monthStart)} a {monthName(row.monthEnd)}
          {row.toValidate && " (a validar)"}. Fuente:{" "}
          <a href={row.sourceUrl} target="_blank" rel="noreferrer" className="underline">
            {row.source}
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Average and change per calendar month over everything stored, with N in sight (R-10). */
export function SeasonalityTable({ data }: { data: Seasonality }) {
  const years = Math.max(0, ...data.months.map((row) => row.years));
  // Twelve rows of "muestra insuficiente" say nothing: say what is missing and when it will appear.
  if (data.months.every((row) => row.average === null)) {
    return (
      <div className="flex max-w-xl flex-col gap-1 rounded-[10px] border bg-card p-[18px]">
        <p className="font-semibold">Todavía no hay suficiente historia</p>
        <p className="text-sm text-muted-foreground">
          La estacionalidad muestra en qué meses el precio suele subir o bajar. Necesita al menos {data.minYears} años de precios y hoy hay {years === 1 ? "1 año" : `${years} años`}.
        </p>
        <p className="text-sm text-muted-foreground">Se completa sola con el tiempo, o de una vez si el administrador carga el historial oficial de la FNC.</p>
      </div>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full max-w-xl text-sm">
        <caption className="mb-1 text-left">
          <span className="font-semibold">Estacionalidad por mes ({data.unit})</span>
          <span className="block text-xs text-muted-foreground">
            Todo el historial guardado. N son los años con dato; con menos de {data.minYears} no se muestra una tendencia.
          </span>
        </caption>
        <thead>
          <tr className="border-b text-left text-xs text-muted-foreground">
            <th scope="col" className="py-1 font-medium">Mes</th>
            <th scope="col" className="py-1 text-right font-medium">Promedio (N)</th>
            <th scope="col" className="py-1 text-right font-medium">Cambio frente al mes anterior (N)</th>
          </tr>
        </thead>
        <tbody>
          {data.months.map((row) => (
            <tr key={row.month} className="border-b">
              <th scope="row" className="py-1 text-left font-normal">{monthName(row.month)}</th>
              <td className="py-1 text-right tabular-nums">
                {row.average === null ? INSUFFICIENT : formatNumber(row.average)} (N={row.years})
              </td>
              <td className="py-1 text-right tabular-nums">
                {row.changePct === null ? INSUFFICIENT : `${row.changePct > 0 ? "+" : ""}${formatNumber(row.changePct)} %`} (N={row.changeYears})
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
