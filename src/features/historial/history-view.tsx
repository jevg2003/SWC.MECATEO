"use client";

import { useQuery } from "@tanstack/react-query";
import { subMonths } from "date-fns";
import { useState } from "react";
import { dateToKey, keyToDate, type DayRange } from "@/components/date/day-keys";
import { DateRangePicker } from "@/components/date/date-range-picker";
import { ChartPanel } from "@/components/layouts/chart-panel";
import { ErrorState } from "@/components/states/error-state";
import { RegionEmpty } from "@/components/states/region-empty";
import { Button } from "@/components/ui/button";
import { historyInput, type History, type HistoryInput } from "@/contracts/history";
import type { HarvestSeason } from "@/contracts/seasonality";
import type { MarketIndicatorId } from "@/contracts/shared/market";
import { bogotaDateKey } from "@/core/time/bogota";
import { ApiError } from "@/features/mercado/api";
import { formatDay, formatNumber } from "@/features/mercado/format";
import { fetchHistory } from "./api";
import { HistoryChart } from "./history-chart";
import { NewsByDay, newsByDay } from "./news-by-day";
import { CALENDARS, seasonBands } from "./seasonality";
import { fetchSeasonality } from "./seasonality-api";
import { HarvestLegend, SeasonalityTable } from "./seasonality-panel";
import { gapRanges, monthlyAverages } from "./series";

const INDICATORS: Record<MarketIndicatorId, string> = { FNC_FR94: "Precio interno FNC FR 94", KC_CLOSE: "Cierre contrato C", TRM: "TRM" };
const VIEWS: Record<HistoryInput["view"], string> = { range: "Rango", year: "Comparar por año" };
const SHOWN_GAPS = 10;
type Calendar = HarvestSeason["calendar"] | "NONE";
const CALENDAR_OPTIONS: Record<Calendar, string> = { ...CALENDARS, NONE: "Sin sombreado" };

function Choice<T extends string>({ label, options, value, onChange }: { label: string; options: Record<T, string>; value: T; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1">
      {(Object.keys(options) as T[]).map((option) => (
        <Button key={option} size="sm" variant={option === value ? "secondary" : "ghost"} aria-pressed={option === value} onClick={() => onChange(option)}>
          {options[option]}
        </Button>
      ))}
    </div>
  );
}

function Gaps({ series }: { series: History["series"] }) {
  const gaps = series.flatMap(({ points }) => gapRanges(points));
  if (gaps.length === 0) return null;
  const text = gaps.slice(0, SHOWN_GAPS).map((gap) => (gap.from === gap.to ? formatDay(gap.from) : `${formatDay(gap.from)} a ${formatDay(gap.to)}`));
  const rest = gaps.length - text.length;
  return (
    <p className="text-xs text-muted-foreground">
      sin dato: {text.join("; ")}
      {rest > 0 && ` y ${rest} tramos más`}
    </p>
  );
}

function MonthlyTable({ history }: { history: History }) {
  const rows = history.series.flatMap(({ points }) => monthlyAverages(points)).filter((row) => row.count > 0).sort((a, b) => a.month.localeCompare(b.month));
  if (rows.length === 0) return null;
  return (
    <div className="overflow-x-auto">
      <table className="w-full max-w-md text-sm">
        <caption className="mb-1 text-left text-sm font-semibold">Promedio mensual ({history.unit})</caption>
        <thead>
          <tr className="border-b text-left text-xs text-muted-foreground">
            <th scope="col" className="py-1 font-medium">Mes</th>
            <th scope="col" className="py-1 text-right font-medium">Promedio</th>
            <th scope="col" className="py-1 text-right font-medium">Días con dato</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.month} className="border-b">
              <th scope="row" className="py-1 text-left font-normal">{row.month}</th>
              <td className="py-1 text-right tabular-nums">{row.average === null ? "sin dato" : formatNumber(row.average)}</td>
              <td className="py-1 text-right tabular-nums">{row.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type Part = "all" | "history" | "seasonality";

function Result({ input, calendar, part }: { input: HistoryInput; calendar: Calendar; part: Part }) {
  const [day, setDay] = useState<string>();
  const query = useQuery({ queryKey: ["history.series", input], queryFn: () => fetchHistory(input) });
  const seasonality = useQuery({ queryKey: ["history.seasonality", input.indicator], queryFn: () => fetchSeasonality(input.indicator) });
  if (query.isPending) return <p className="text-sm text-muted-foreground">Cargando historial…</p>;
  if (query.isError) {
    if (query.error instanceof ApiError && query.error.code === "PENDING_REGISTRATION") {
      return <RegionEmpty title="Pendiente de alta" description="Su correo todavía no está registrado. Pida a un Administrador que lo dé de alta." />;
    }
    return <ErrorState message="No pudimos traer el historial." onRetry={() => void query.refetch()} />;
  }
  const history = query.data;
  if (!history.series.some(({ points }) => points.some((point) => point.value !== null))) {
    return <RegionEmpty title="sin dato" description="No hay valores guardados en este periodo." />;
  }
  const days = newsByDay(history.news);
  const seasons = seasonality.data?.seasons.filter((row) => row.calendar === calendar) ?? [];
  if (part === "seasonality") {
    return (
      <div className="flex flex-col gap-4">
        {seasonality.data && <SeasonalityTable data={seasonality.data} />}
        {seasonality.isError && <ErrorState message="No pudimos traer la estacionalidad." onRetry={() => void seasonality.refetch()} />}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <ChartPanel
        title={`${INDICATORS[history.indicator]} (${history.unit})`}
        description={input.view === "year" ? `Mismo periodo del año: ${history.series.map((s) => s.year).join(", ")}` : `${formatDay(input.from)} a ${formatDay(input.to)}`}
      >
        <HistoryChart series={history.series} unit={history.unit} marks={days.map(({ date, items }) => ({ date, count: items.length }))} bands={seasonBands(seasons, input.from, input.to, history.series[0]!.year)} onSelectDay={setDay} />
        <HarvestLegend seasons={seasons} />
        <Gaps series={history.series} />
      </ChartPanel>
      <NewsByDay days={days} selected={day} onSelect={setDay} />
      <MonthlyTable history={history} />
      {part === "all" && seasonality.data && <SeasonalityTable data={seasonality.data} />}
      {part === "all" && seasonality.isError && <ErrorState message="No pudimos traer la estacionalidad." onRetry={() => void seasonality.refetch()} />}
    </div>
  );
}

/** Historial (F5-1a, RF-02), now a tab of Mercado: /historial (F5-1a, RF-02): date range, year-over-year overlay and monthly average. */
export function HistoryView({ part = "all" }: { part?: Part }) {
  const [today] = useState(() => bogotaDateKey(new Date()));
  const [indicator, setIndicator] = useState<MarketIndicatorId>("FNC_FR94");
  const [view, setView] = useState<HistoryInput["view"]>("range");
  const [range, setRange] = useState<DayRange>(() => ({ fromDate: dateToKey(subMonths(keyToDate(today), 12)), toDate: today }));
  const [calendar, setCalendar] = useState<Calendar>("CO_A");
  const input = historyInput.safeParse({ indicator, view, from: range.fromDate, to: range.toDate });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Choice label="Indicador" options={INDICATORS} value={indicator} onChange={setIndicator} />
        {part !== "seasonality" && (
          <>
            <Choice label="Vista" options={VIEWS} value={view} onChange={setView} />
            <Choice label="Calendario de cosecha" options={CALENDAR_OPTIONS} value={calendar} onChange={setCalendar} />
            <DateRangePicker label="Periodo" value={range} today={today} onChange={(next) => next && setRange(next)} />
          </>
        )}
      </div>
      {input.success ? (
        <Result input={input.data} calendar={calendar} part={part} />
      ) : (
        <p role="alert" className="text-sm text-destructive">
          {input.error.issues[0]?.message}
        </p>
      )}
    </div>
  );
}
