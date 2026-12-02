"use client";

import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartPanel } from "@/components/layouts/chart-panel";
import { RegionEmpty } from "@/components/states/region-empty";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import type { MarketIndicator, SeriesPoint } from "@/contracts/shared/market";
import { formatDay, formatNumber } from "./format";

const CONFIG: ChartConfig = { value: { label: "Valor", color: "var(--info)" } };
const AXIS = { tickLine: false, axisLine: false } as const;

/** Series of the selected indicator, read from the database. */
export function MarketChart({ indicator, points }: { indicator: MarketIndicator; points: SeriesPoint[] }) {
  const data = points.map((point) => ({ date: point.date, value: Number(point.value) }));
  const first = points[0];
  const last = points.at(-1);

  return (
    <ChartPanel
      title={`${indicator.label} (${indicator.unit})`}
      description={first && last ? `${formatDay(first.date)} a ${formatDay(last.date)}` : undefined}
    >
      {data.length === 0 ? (
        <RegionEmpty title="Sin datos guardados" description="La serie aparece cuando haya al menos un dato." />
      ) : (
        <ChartContainer config={CONFIG} className="aspect-auto h-64 w-full min-w-0">
          <AreaChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="date" tickFormatter={(value: string) => formatDay(value)} minTickGap={48} {...AXIS} />
            <YAxis domain={["auto", "auto"]} width={64} tickFormatter={(value: number) => formatNumber(value)} {...AXIS} />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  labelFormatter={(value) => formatDay(String(value))}
                  formatter={(value) => [`${formatNumber(Number(value ?? 0))} ${indicator.unit}`, ""]}
                />
              }
            />
            <Area dataKey="value" type="monotone" stroke="var(--color-value)" strokeWidth={1.5} fill="var(--color-value)" fillOpacity={0.12} dot={false} isAnimationActive={false} />
          </AreaChart>
        </ChartContainer>
      )}
    </ChartPanel>
  );
}
