"use client";

import { CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import type { HistorySeries } from "@/contracts/history";
import { formatDay, formatNumber } from "@/features/mercado/format";
import { SEASON_COLORS, type Band } from "./seasonality";
import { dayOffset } from "./series";

const AXIS = { tickLine: false, axisLine: false } as const;
const dayMonth = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", timeZone: "UTC" });
const offsetLabel = (offset: number) => dayMonth.format(new Date(Date.UTC(2000, 0, 1) + offset * 86_400_000));

export interface NewsMark {
  date: string;
  count: number;
}

/** Dot at the foot of the day's line. The 28px circle around it is what a finger touches. */
function Mark({ x, y, label, onSelect }: { x: number; y: number; label: string; onSelect: () => void }) {
  return (
    <g role="button" tabIndex={0} aria-label={label} className="cursor-pointer" onClick={onSelect} onKeyDown={(event) => (event.key === "Enter" || event.key === " ") && onSelect()}>
      <title>{label}</title>
      <circle cx={x} cy={y} r={14} fill="transparent" />
      <circle cx={x} cy={y} r={5} fill="var(--primary)" stroke="var(--background)" strokeWidth={1.5} />
    </g>
  );
}

/** One line per series. A missing value cuts the line (`connectNulls={false}`): nothing is interpolated. */
export function HistoryChart({ series, unit, marks, bands, onSelectDay }: { series: HistorySeries[]; unit: string; marks: NewsMark[]; bands: Band[]; onSelectDay: (date: string) => void }) {
  const lines = series.map(({ year, points }, index) => ({
    key: `y${year}`,
    label: String(year),
    color: `var(--chart-${(index % 5) + 1})`,
    data: points.map((point) => ({ x: dayOffset(point.date, year), date: point.date, value: point.value === null ? null : Number(point.value) })),
  }));
  const config: ChartConfig = Object.fromEntries(lines.map((line) => [line.key, { label: line.label, color: line.color }]));

  return (
    <ChartContainer config={config} className="aspect-auto h-72 w-full min-w-0">
      <LineChart margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="x" type="number" domain={["dataMin", "dataMax"]} tickFormatter={offsetLabel} minTickGap={48} {...AXIS} />
        <YAxis domain={["auto", "auto"]} width={64} tickFormatter={(value: number) => formatNumber(value)} {...AXIS} />
        {bands.map((band) => (
          <ReferenceArea key={`${band.season}:${band.x1}`} x1={band.x1} x2={band.x2} ifOverflow="hidden" fill={SEASON_COLORS[band.season]} fillOpacity={0.15} />
        ))}
        <ChartTooltip
          content={
            <ChartTooltipContent
              hideLabel
              formatter={(value, name, item) => [`${name}: ${formatDay(String(item.payload.date))} · ${formatNumber(Number(value))} ${unit}`, ""]}
            />
          }
        />
        {/* Marks only come with the range view, which has one series. */}
        {marks.map((mark) => (
          <ReferenceLine
            key={mark.date}
            x={dayOffset(mark.date, series[0]!.year)}
            stroke="var(--border)"
            strokeDasharray="2 3"
            label={({ viewBox }: { viewBox?: { x?: number; y?: number; height?: number } }) => (
              <Mark
                x={viewBox?.x ?? 0}
                y={(viewBox?.y ?? 0) + (viewBox?.height ?? 0) - 6}
                label={`${formatDay(mark.date)}: ${mark.count === 1 ? "1 noticia" : `${mark.count} noticias`}`}
                onSelect={() => onSelectDay(mark.date)}
              />
            )}
          />
        ))}
        {lines.map((line) => (
          <Line key={line.key} name={line.label} data={line.data} dataKey="value" stroke={line.color} strokeWidth={1.5} dot={{ r: 1 }} connectNulls={false} isAnimationActive={false} />
        ))}
      </LineChart>
    </ChartContainer>
  );
}
