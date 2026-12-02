"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { DatePicker } from "@/components/date/date-picker";
import { FilterSelect } from "@/components/layouts/filter-select";
import type { Comparison } from "@/contracts/operations";
import { addDaysToKey, bogotaDateKey } from "@/core/time/bogota";
import { fetchComparison } from "./api";

const cop = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });
const money = (value: string | null) => (value === null ? "Sin dato" : `$${cop.format(Number(value))}`);
const gap = (pct: string | null) => (pct === null ? "Sin dato" : `${Number(pct) > 0 ? "+" : ""}${pct.replace(".", ",")} %`);

function Side({ title, side }: { title: string; side: Comparison["sales"] }) {
  return (
    <div className="flex flex-col gap-1">
      <h3 className="font-medium">{title}</h3>
      {side.count === 0 ? (
        <p className="text-muted-foreground">Sin operaciones en el período.</p>
      ) : (
        <>
          <p>
            Promedio propio: {money(side.avgCopCarga)} por carga ({side.count} operaciones)
          </p>
          <p>Frente a la FNC: {gap(side.vsFncPct)}</p>
          <p>Frente a la competencia: {gap(side.vsCompetitorsPct)}</p>
        </>
      )}
      {side.excluded > 0 && <p className="text-muted-foreground">{side.excluded} en dólares sin TRM no se incluyen.</p>}
    </div>
  );
}

/** R-13: own prices against the market, for one coffee type and period. Prices only, no costs or margins. */
export function ComparisonPanel({ coffeeTypes }: { coffeeTypes: { code: string; name: string }[] }) {
  const [today] = useState(() => bogotaDateKey(new Date()));
  const [from, setFrom] = useState(() => addDaysToKey(today, -30));
  const [to, setTo] = useState(today);
  const [type, setType] = useState("");
  const coffeeType = type || (coffeeTypes.find((t) => t.code === "pergamino_seco") ?? coffeeTypes[0])?.code;
  const query = useQuery({
    queryKey: ["operations.comparison", from, to, coffeeType],
    queryFn: () => fetchComparison({ from, to, coffeeType: coffeeType! }),
    enabled: coffeeType !== undefined,
    retry: false,
  });
  const data = query.data;

  return (
    <section aria-label="Comparación con el mercado" className="flex flex-col gap-3 rounded-lg border p-3 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-1.5">
          Desde <DatePicker id="comparison-from" label="Desde" value={from} onChange={(next) => next && setFrom(next)} />
        </label>
        <label className="flex items-center gap-1.5">
          Hasta <DatePicker id="comparison-to" label="Hasta" value={to} onChange={(next) => next && setTo(next)} />
        </label>
        {/* The empty option of the filter stands for the default type. */}
        <FilterSelect
          label="Café"
          value={type}
          onChange={setType}
          allLabel={coffeeTypes.find((t) => t.code === coffeeType)?.name ?? "Tipo"}
          options={coffeeTypes.filter((t) => t.code !== coffeeType || t.code === type).map((t) => ({ value: t.code, label: t.name }))}
        />
      </div>
      {query.error && <p role="alert" className="text-destructive">{query.error.message}</p>}
      {data && (
        <>
          <p className="text-muted-foreground">
            Precio FNC promedio: {money(data.market.fncCopCarga)} por carga ({data.market.days} días). Competencia promedio: {money(data.competitors.copCarga)} por carga ({data.competitors.prices} precios). Sin ajuste por factor de rendimiento.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Side title="Compras" side={data.purchases} />
            <Side title="Ventas" side={data.sales} />
          </div>
        </>
      )}
    </section>
  );
}
