"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { AsideLayout, AsidePanel } from "@/components/layouts/aside-layout";
import { IndicatorStrip, type Indicator } from "@/components/layouts/indicator-strip";
import { Badge } from "@/components/reui/badge";
import { ErrorState } from "@/components/states/error-state";
import { RegionEmpty } from "@/components/states/region-empty";
import type { MarketIndicator, MarketIndicatorId, MarketSnapshot } from "@/contracts/shared/market";
import { Term } from "@/components/states/term";
import type { GlossaryKey } from "@/lib/glossary";
import { ApiError, fetchMarket } from "./api";
import { DailyQuotesForm } from "./daily-quotes-form";
import { formatDay, formatNumber } from "./format";
import { MarketChart } from "./market-chart";

const LOADING_LABELS = ["TRM", "Precio interno FNC FR 94", "Cierre contrato C publicado por la FNC"];

function Note({ indicator }: { indicator: MarketIndicator }) {
  if (indicator.valueDate === null) return null;
  const period = indicator.validTo && indicator.validTo !== indicator.valueDate ? `${formatDay(indicator.valueDate)} a ${formatDay(indicator.validTo)}` : formatDay(indicator.valueDate);
  return (
    <span className="flex flex-col gap-0.5">
      <span>
        {indicator.unit} · {period}
      </span>
      <span>Fuente: {indicator.source}</span>
      <span>Cargado por: {indicator.enteredBy ?? "captura automática"}</span>
      {indicator.stale && (
        <Badge variant="warning-light" className="self-start">
          Desactualizado
        </Badge>
      )}
    </span>
  );
}

const LABEL_TERMS: Partial<Record<MarketIndicatorId, GlossaryKey>> = { TRM: "trm", FNC_FR94: "fnc", KC_CLOSE: "contratoC" };

function toStripItem(indicator: MarketIndicator): Indicator {
  const term = LABEL_TERMS[indicator.id];
  return {
    id: indicator.id,
    label: indicator.label,
    help: term ? <Term k={term}>¿qué es?</Term> : undefined,
    // null renders "Sin dato": a missing value is never shown as 0.
    value: indicator.value === null ? null : formatNumber(Number(indicator.value)),
    note: indicator.value === null ? (indicator.stale ? <Badge variant="warning-light">Desactualizado</Badge> : undefined) : <Note indicator={indicator} />,
  };
}

function MarketPanel({ snapshot }: { snapshot: MarketSnapshot }) {
  const [selected, setSelected] = useState<MarketIndicatorId>("FNC_FR94");
  const indicator = snapshot.indicators.find((item) => item.id === selected) ?? snapshot.indicators[0];

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Indicadores" data-tour="mercado.precios">
        <IndicatorStrip items={snapshot.indicators.map(toStripItem)} selected={selected} onSelect={(id) => setSelected(id as MarketIndicatorId)} />
      </section>
      <AsideLayout
        asideWidth={340}
        main={
          indicator && (
            <section aria-label="Serie" data-tour="mercado.grafica">
              <MarketChart indicator={indicator} points={snapshot.series[indicator.id]} />
              <p className="mt-2 text-xs text-muted-foreground">
                Fuente:{" "}
                <a href={indicator.sourceUrl} target="_blank" rel="noreferrer" className="text-primary underline">
                  {indicator.source}
                </a>
              </p>
            </section>
          )
        }
        aside={
          snapshot.canLoadDailyPrice ? (
            snapshot.autoCapture ? (
              <details data-tour="mercado.corregir" className="rounded-[10px] border bg-card p-[18px]">
                <summary className="cursor-pointer text-[15px] font-semibold">Corregir un precio</summary>
                <p className="mt-1 mb-3 text-[13px] text-muted-foreground">Los precios se capturan solos de la FNC. Use esto solo si uno salió mal; su valor queda como corrección.</p>
                <DailyQuotesForm />
              </details>
            ) : (
              <div data-tour="mercado.corregir">
                <AsidePanel title="Precio diario FNC" description="Un solo registro para el día. Revise antes de guardar.">
                <DailyQuotesForm />
                </AsidePanel>
              </div>
            )
          ) : null
        }
      />
    </div>
  );
}

/** /mercado (F1-8): TRM, FNC FR 94 and KC close with date, source, who loaded it and staleness. */
export function MercadoView() {
  const query = useQuery({ queryKey: ["market.snapshot"], queryFn: fetchMarket, refetchInterval: 5 * 60_000 });

  if (query.isPending) {
    return <IndicatorStrip items={LOADING_LABELS.map((label) => ({ id: label, label, value: null, loading: true }))} />;
  }
  if (query.isError) {
    if (query.error instanceof ApiError && query.error.code === "PENDING_REGISTRATION") {
      return <RegionEmpty title="Pendiente de alta" description="Su correo todavía no está registrado. Pida a un Administrador que lo dé de alta." />;
    }
    return <ErrorState message="No pudimos traer los datos de mercado." onRetry={() => void query.refetch()} />;
  }
  return <MarketPanel snapshot={query.data} />;
}
