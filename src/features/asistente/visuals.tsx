"use client";

import { useMutation } from "@tanstack/react-query";
import { useMemo, useState, type ReactNode } from "react";
import { Badge } from "@/components/reui/badge";
import { Button } from "@/components/ui/button";
import { fetchBand } from "@/features/precio/api";
import { formatDay, formatNumber } from "@/features/mercado/format";

/**
 * Components the assistant can show inside an answer. The assistant never writes their content: each one is drawn from
 * the data a read tool returned (already validated on the server), so a figure on screen is a figure it queried.
 * A tool without an entry here only shows its line in "Cómo lo pensó".
 */

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const dataOf = (output: unknown): Record<string, unknown> | null => (isRecord(output) && output.status === "ok" && isRecord(output.data) ? output.data : null);
const cop = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });

function Card({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2.5 rounded-xl border bg-card px-3.5 py-3">
      <div>
        <h4 className="text-sm font-semibold">{title}</h4>
        {note ? <p className="text-xs text-muted-foreground">{note}</p> : null}
      </div>
      {children}
    </section>
  );
}

// ------------------------------------------------------------------ chart

interface Point {
  date: string;
  value: number | null;
}

const LABELS: Record<string, string> = { FNC_FR94: "Precio interno FNC FR 94", KC_CLOSE: "Cierre contrato C", TRM: "TRM" };

function pointsOf(history: unknown): { indicator: string; unit: string; points: Point[] } | null {
  if (!isRecord(history) || !Array.isArray(history.points) || typeof history.indicator !== "string") return null;
  const points = history.points.flatMap((item): Point[] => {
    if (!isRecord(item) || typeof item.date !== "string") return [];
    const value = item.value === null || item.value === undefined ? null : Number(item.value);
    return [{ date: item.date, value: value !== null && Number.isFinite(value) ? value : null }];
  });
  return points.some((point) => point.value !== null) ? { indicator: history.indicator, unit: typeof history.unit === "string" ? history.unit : "", points } : null;
}

const W = 560;
const H = 180;
const PAD = { l: 8, r: 8, t: 10, b: 18 };

/** A line chart you can run a finger or the pointer across to read each day. A missing day breaks the line: it is never filled in. */
export function ChartCard({ indicator, unit, points }: { indicator: string; unit: string; points: Point[] }) {
  const [active, setActive] = useState<number | null>(null);
  const geometry = useMemo(() => {
    const values = points.flatMap((point) => (point.value === null ? [] : [point.value]));
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const x = (index: number) => PAD.l + (index / Math.max(1, points.length - 1)) * (W - PAD.l - PAD.r);
    const y = (value: number) => PAD.t + (1 - (value - min) / span) * (H - PAD.t - PAD.b);
    const segments: string[] = [];
    let current: string[] = [];
    points.forEach((point, index) => {
      if (point.value === null) {
        if (current.length > 1) segments.push(current.join(" "));
        current = [];
      } else current.push(`${x(index).toFixed(1)},${y(point.value).toFixed(1)}`);
    });
    if (current.length > 1) segments.push(current.join(" "));
    return { x, y, segments, min, max };
  }, [points]);

  const shown = active ?? points.map((point, index) => (point.value === null ? -1 : index)).reduce((a, b) => Math.max(a, b), -1);
  const point = shown >= 0 ? points[shown] : undefined;
  const title = LABELS[indicator] ?? indicator;
  const from = points[0]!.date;
  const to = points.at(-1)!.date;

  const move = (clientX: number, box: DOMRect) => {
    const ratio = (clientX - box.left) / box.width;
    setActive(Math.min(points.length - 1, Math.max(0, Math.round(ratio * (points.length - 1)))));
  };

  return (
    <Card title={`${title}${unit ? ` (${unit})` : ""}`} note={`${formatDay(from)} a ${formatDay(to)}`}>
      <div aria-live="polite" className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-semibold tabular-nums">{point?.value != null ? formatNumber(point.value) : "sin dato"}</span>
        <span className="text-xs text-muted-foreground">{point ? formatDay(point.date) : ""}</span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`${title}: de ${formatNumber(geometry.min)} a ${formatNumber(geometry.max)} entre ${formatDay(from)} y ${formatDay(to)}`}
        className="h-auto w-full touch-none"
        onPointerMove={(event) => move(event.clientX, event.currentTarget.getBoundingClientRect())}
        onPointerLeave={() => setActive(null)}
      >
        <line x1={PAD.l} x2={W - PAD.r} y1={H - PAD.b} y2={H - PAD.b} stroke="var(--border)" />
        {geometry.segments.map((segment) => (
          <polyline key={segment.slice(0, 24)} points={segment} fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinejoin="round" />
        ))}
        {point?.value != null && (
          <>
            <line x1={geometry.x(shown)} x2={geometry.x(shown)} y1={PAD.t} y2={H - PAD.b} stroke="var(--border)" />
            <circle cx={geometry.x(shown)} cy={geometry.y(point.value)} r="4" fill="var(--primary)" />
          </>
        )}
        <text x={PAD.l} y={H - 3} fontSize="11" fill="var(--muted-foreground)">
          {formatDay(from)}
        </text>
        <text x={W - PAD.r} y={H - 3} fontSize="11" textAnchor="end" fill="var(--muted-foreground)">
          {formatDay(to)}
        </text>
      </svg>
      <p className="text-xs text-muted-foreground">Mínimo {formatNumber(geometry.min)} · máximo {formatNumber(geometry.max)}. Los días sin dato quedan en blanco.</p>
    </Card>
  );
}

// ------------------------------------------------------------------ price band

const LIGHT = {
  GREEN: { label: "Verde: su precio está por debajo de la banda", dot: "bg-success" },
  YELLOW: { label: "Amarillo: su precio está en el límite", dot: "bg-warning" },
  RED: { label: "Rojo: su precio supera la referencia", dot: "bg-destructive" },
} as const;

interface BandData {
  date: string;
  band: { lowCopCarga: number; highCopCarga: number; lowCopKg: number; highCopKg: number };
  light: keyof typeof LIGHT | null;
}

function bandOf(data: Record<string, unknown>): BandData | null {
  if (data.status !== "OK" || !isRecord(data.band) || typeof data.date !== "string") return null;
  const { lowCopCarga, highCopCarga, lowCopKg, highCopKg } = data.band;
  if (![lowCopCarga, highCopCarga, lowCopKg, highCopKg].every((n) => typeof n === "number")) return null;
  const light = typeof data.light === "string" && data.light in LIGHT ? (data.light as keyof typeof LIGHT) : null;
  return { date: data.date, band: { lowCopCarga, highCopCarga, lowCopKg, highCopKg } as BandData["band"], light };
}

/** The band with a field to try your own price: it asks the same endpoint as the Precio máximo page, so the light is the real one. */
export function BandCard({ band, coffeeType, fr }: { band: BandData; coffeeType: string | null; fr: number | null }) {
  const [price, setPrice] = useState("");
  const [light, setLight] = useState<BandData["light"]>(band.light);
  const check = useMutation({
    mutationFn: (digits: string) => fetchBand({ coffeeType: coffeeType!, fr: fr!, price: digits }),
    onSuccess: (answer) => setLight(answer.light),
  });
  const digits = price.replace(/\D/g, "");

  return (
    <Card title="Precio máximo de compra" note={`Publicado el ${formatDay(band.date)}${fr ? ` · FR ${fr}` : ""}`}>
      <p className="text-lg font-semibold tabular-nums">
        Hasta aprox. ${cop.format(band.band.lowCopCarga)} – ${cop.format(band.band.highCopCarga)} por carga
      </p>
      <p className="text-sm text-muted-foreground tabular-nums">
        ≈ ${cop.format(band.band.lowCopKg)} – ${cop.format(band.band.highCopKg)} por kg
      </p>
      {coffeeType && fr ? (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (digits) check.mutate(digits);
          }}
        >
          <label className="flex min-w-40 flex-1 flex-col gap-1 text-[13px] font-medium">
            ¿Y si pago? (COP por carga)
            <input
              inputMode="numeric"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              placeholder="2.140.000"
              className="h-9 rounded-md border bg-background px-2.5 text-sm"
            />
          </label>
          <Button type="submit" size="sm" disabled={!digits || check.isPending}>
            Ver semáforo
          </Button>
        </form>
      ) : null}
      {check.isError && (
        <p role="alert" className="text-sm text-destructive">
          No se pudo consultar. Intente de nuevo.
        </p>
      )}
      {light && (
        <p className="flex items-center gap-2 text-sm" role="status">
          <span aria-hidden="true" className={`size-3 rounded-full ${LIGHT[light].dot}`} />
          {LIGHT[light].label}
        </p>
      )}
    </Card>
  );
}

// ------------------------------------------------------------------ prices of the day

interface Indicator {
  id: string;
  label: string;
  unit: string;
  value: string | null;
  valueDate: string | null;
  source: string;
  stale: boolean;
}

function indicatorsOf(data: Record<string, unknown>): Indicator[] {
  if (!Array.isArray(data.indicators)) return [];
  return data.indicators.flatMap((item): Indicator[] => {
    if (!isRecord(item) || typeof item.id !== "string" || typeof item.label !== "string") return [];
    return [
      {
        id: item.id,
        label: item.label,
        unit: typeof item.unit === "string" ? item.unit : "",
        value: typeof item.value === "string" ? item.value : null,
        valueDate: typeof item.valueDate === "string" ? item.valueDate : null,
        source: typeof item.source === "string" ? item.source : "",
        stale: item.stale === true,
      },
    ];
  });
}

export function PricesCard({ indicators }: { indicators: Indicator[] }) {
  return (
    <Card title="Precios de hoy" note="Cada uno con su unidad, fecha y fuente.">
      <ul className="grid gap-2 sm:grid-cols-3">
        {indicators.map((item) => (
          <li key={item.id} className="flex flex-col gap-0.5 rounded-lg border px-2.5 py-2">
            <span className="text-xs text-muted-foreground">{item.label}</span>
            <span className="text-base font-semibold tabular-nums">{item.value === null ? "Sin dato" : formatNumber(Number(item.value))}</span>
            <span className="text-xs text-muted-foreground">{item.unit}</span>
            <span className="text-xs text-muted-foreground">
              {item.valueDate ? formatDay(item.valueDate) : ""} · {item.source}
            </span>
            {item.stale && (
              <Badge variant="warning-light" className="self-start">
                Desactualizado
              </Badge>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

// ------------------------------------------------------------------ competition

interface Row {
  name: string;
  point: string;
  price: string;
  unit: string;
  date: string;
  stale: boolean;
}

function competitionRows(data: Record<string, unknown>): Row[] {
  if (!Array.isArray(data.competitors)) return [];
  return data.competitors.flatMap((competitor): Row[] => {
    if (!isRecord(competitor) || typeof competitor.name !== "string" || !Array.isArray(competitor.prices)) return [];
    return competitor.prices.flatMap((price): Row[] => {
      if (!isRecord(price) || typeof price.price !== "string" || typeof price.date !== "string") return [];
      return [
        {
          name: competitor.name as string,
          point: typeof price.point === "string" ? price.point : "",
          price: price.price,
          unit: typeof price.unit === "string" ? price.unit.toLowerCase() : "",
          date: price.date,
          stale: price.stale === true,
        },
      ];
    });
  });
}

export function CompetitionCard({ rows }: { rows: Row[] }) {
  const [all, setAll] = useState(false);
  const sorted = [...rows].sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name));
  const shown = all ? sorted : sorted.slice(0, 6);
  return (
    <Card title="Precios de la competencia" note={`${rows.length} ${rows.length === 1 ? "precio" : "precios"}, el más reciente primero.`}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[360px] text-[13px] tabular-nums">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th className="py-1 pr-2 font-medium">Competidor</th>
              <th className="py-1 pr-2 text-right font-medium">Precio</th>
              <th className="py-1 font-medium">Fecha</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((row, index) => (
              <tr key={`${row.name}-${row.point}-${index}`} className="border-t">
                <td className="py-1 pr-2">
                  {row.name}
                  {row.point ? <span className="text-muted-foreground"> · {row.point}</span> : null}
                </td>
                <td className="py-1 pr-2 text-right">
                  ${cop.format(Number(row.price))} <span className="text-muted-foreground">por {row.unit}</span>
                </td>
                <td className="py-1">
                  {formatDay(row.date)} {row.stale ? <span className="text-muted-foreground">(desactualizado)</span> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > 6 && (
        <Button type="button" variant="ghost" size="sm" className="self-start" onClick={() => setAll(!all)}>
          {all ? "Ver menos" : `Ver los ${rows.length}`}
        </Button>
      )}
    </Card>
  );
}

// ------------------------------------------------------------------ registry

/** The component for a tool result, or null when that tool has none. */
export function visualOf(toolName: string, output: unknown, input?: unknown): ReactNode | null {
  const data = dataOf(output);
  if (!data) return null;
  switch (toolName) {
    case "get_price_history": {
      const history = pointsOf(data);
      return history ? <ChartCard {...history} /> : null;
    }
    case "get_trm": {
      const history = pointsOf(data.history);
      return history ? <ChartCard {...history} /> : null;
    }
    case "get_price_band": {
      const band = bandOf(data);
      const asked = isRecord(input) ? input : {};
      const coffeeType = typeof asked.coffeeType === "string" ? asked.coffeeType : null;
      const fr = typeof asked.fr === "number" ? asked.fr : null;
      return band ? <BandCard band={band} coffeeType={coffeeType} fr={fr} /> : null;
    }
    case "get_market_snapshot": {
      const indicators = indicatorsOf(data);
      return indicators.length > 0 ? <PricesCard indicators={indicators} /> : null;
    }
    case "get_competition": {
      const rows = competitionRows(data);
      return rows.length > 0 ? <CompetitionCard rows={rows} /> : null;
    }
    default:
      return null;
  }
}

/** Tools whose result has a component: the answer should not repeat its figures one by one. */
export const VISUAL_TOOLS = ["get_price_history", "get_trm", "get_price_band", "get_market_snapshot", "get_competition"] as const;
