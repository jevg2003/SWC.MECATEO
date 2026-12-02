"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/reui/badge";
import { SectionHeader } from "@/components/layouts/section-header";
import { ErrorState } from "@/components/states/error-state";
import { Button } from "@/components/ui/button";
import type { AlertView, NoSignalReason } from "@/contracts/alerts";
import { ApiError } from "@/features/mercado/api";
import { formatDay } from "@/features/mercado/format";
import { fetchAlerts, postAlertSeen } from "./api";

const REASONS: Record<NoSignalReason, string> = {
  NO_BACKTEST_APPROVED: "Todavía no hay un backtest aprobado.",
  DOES_NOT_BEAT_BASELINE: "El modelo no supera la referencia histórica.",
  INSUFFICIENT_DATA: "No hay datos suficientes.",
  STALE_DATA: "El precio FNC está desactualizado.",
  NEUTRAL_ZONE: "La probabilidad está en la zona neutra (40 % a 60 %).",
};

const TITLES: Record<AlertView["outcome"], string> = {
  KEEP: "Guardar el café",
  SELL: "Vender",
  DOWNSIDE_RISK: "Riesgo de baja: considerar cubrir",
  NO_SIGNAL: "Sin señal",
};

/** The reason there is no signal, or the signal's name. */
const summary = (alert: AlertView) => (alert.noSignalReason ? `Sin señal: ${REASONS[alert.noSignalReason]}` : TITLES[alert.outcome]);

const QUERY_KEY = ["alerts.list"];

/** Neutral on purpose (DEC-01): "Sin señal" has no arrow and no recommendation colour. One row per alert, no card. */
function AlertCard({ alert, onSeen, saving }: { alert: AlertView; onSeen: () => void; saving: boolean }) {
  return (
    <div role="article" aria-label={`Alerta a ${alert.horizonDays} días`} className="grid gap-x-3 gap-y-1 border-t py-3 sm:grid-cols-[150px_minmax(0,1fr)_auto] sm:items-start">
      <div className="flex flex-wrap items-center gap-2 text-[13.5px]">
        <span className="font-semibold">Horizonte de {alert.horizonDays} días</span>
        {!alert.seen && <Badge variant="primary-light">Nueva</Badge>}
      </div>
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-sm font-medium">{TITLES[alert.outcome]}</p>
        {alert.noSignalReason && <p className="text-sm text-muted-foreground">{REASONS[alert.noSignalReason]}</p>}
        {alert.statement && <p className="text-sm text-muted-foreground">{alert.statement}</p>}
        {(alert.backtestText || alert.costNote) && (
          <details className="text-[13px] text-muted-foreground">
            <summary className="cursor-pointer text-primary">En qué se basa</summary>
            <p className="mt-1">Precio interno FNC FR 94. Casos parecidos: el precio venía en la misma dirección en el mismo número de días.</p>
            {alert.backtestText && <p>{alert.backtestText}</p>}
            {alert.costNote && <p>{alert.costNote}</p>}
          </details>
        )}
        <p className="text-xs text-muted-foreground">Evaluada el {formatDay(alert.valueDate)} · estimación, no certeza</p>
      </div>
      {!alert.seen && (
        <Button variant="outline" size="sm" disabled={saving} onClick={onSeen}>
          Marcar como vista
        </Button>
      )}
    </div>
  );
}

/** Alerts zone of /mercado (F6-2a, RF-10). Shown on the board only: nothing is sent outside. */
export function AlertsZone() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: QUERY_KEY, queryFn: fetchAlerts, refetchInterval: 5 * 60_000 });
  const seen = useMutation({ mutationFn: postAlertSeen, onSuccess: () => client.invalidateQueries({ queryKey: QUERY_KEY }) });

  if (query.isPending) return null;
  if (query.isError) {
    // The market view below already explains "Pendiente de alta".
    if (query.error instanceof ApiError && query.error.code === "PENDING_REGISTRATION") return null;
    return <ErrorState message="No pudimos traer las alertas." onRetry={() => void query.refetch()} />;
  }
  const { current, history, newCount } = query.data;

  return (
    <section aria-label="Alertas" data-tour="mercado.alertas" className="flex flex-col">
      <SectionHeader
        title="Alertas"
        description="Qué señalan los datos para los próximos días."
        actions={newCount > 0 ? <Badge variant="primary-light">{newCount === 1 ? "1 nueva" : `${newCount} nuevas`}</Badge> : undefined}
      />
      {current.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sin alertas vigentes</p>
      ) : (
        <div className="flex flex-col">
          {current.map((alert) => (
            <AlertCard key={alert.id} alert={alert} saving={seen.isPending} onSeen={() => seen.mutate(alert.id)} />
          ))}
        </div>
      )}
      {seen.isError && (
        <p role="alert" className="text-sm text-destructive">
          No pudimos marcar la alerta como vista.
        </p>
      )}
      {history.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm text-muted-foreground">Historial de vencidas ({history.length})</summary>
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {history.map((alert) => (
              <li key={alert.id}>
                {formatDay(alert.valueDate)} · {alert.horizonDays} días · {summary(alert)}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
