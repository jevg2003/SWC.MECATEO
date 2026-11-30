"use client";

import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import type { HistorySeries } from "@/contracts/history";
import { formatDay, formatNumber } from "@/features/mercado/format";
import { dayOffset } from "./series";

const AXIS = { tickLine: false, axisLine: false } as const;
const dayMonth = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", timeZone: "UTC" });
const offsetLabel = (offset: number) => dayMonth.format(new Date(Date.UTC(2000, 0, 1) + offset * 86_400_000));

/** One line per series. A missing value cuts the line (`connectNulls={false}`): nothing is interpolated. */
export function HistoryChart({ series, unit }: { series: HistorySeries[]; unit: string }) {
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
        <ChartTooltip
          content={
            <ChartTooltipContent
              hideLabel
              formatter={(value, name, item) => [`${name}: ${formatDay(String(item.payload.date))} · ${formatNumber(Number(value))} ${unit}`, ""]}
            />
          }
        />
        {lines.map((line) => (
          <Line key={line.key} name={line.label} data={line.data} dataKey="value" stroke={line.color} strokeWidth={1.5} dot={{ r: 1 }} connectNulls={false} isAnimationActive={false} />
        ))}
      </LineChart>
    </ChartContainer>
  );
}
