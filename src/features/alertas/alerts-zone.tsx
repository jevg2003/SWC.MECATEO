"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/reui/badge";
import { ErrorState } from "@/components/states/error-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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

const QUERY_KEY = ["alerts.list"];

/** Neutral on purpose (DEC-01): "Sin señal" has no arrow and no recommendation colour. */
function AlertCard({ alert, onSeen, saving }: { alert: AlertView; onSeen: () => void; saving: boolean }) {
  return (
    <Card role="article" aria-label={`Alerta a ${alert.horizonDays} días`}>
      <CardHeader>
        <CardDescription className="flex items-center justify-between gap-2">
          <span>Horizonte de {alert.horizonDays} días</span>
          {!alert.seen && <Badge variant="outline">Nueva</Badge>}
        </CardDescription>
        <CardTitle>Sin señal</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col items-start gap-2">
        <p className="text-sm">{REASONS[alert.noSignalReason]}</p>
        <p className="text-xs text-muted-foreground">Evaluada el {formatDay(alert.valueDate)} · estimación, no certeza</p>
        {!alert.seen && (
          <Button variant="outline" size="sm" disabled={saving} onClick={onSeen}>
            Marcar como vista
          </Button>
        )}
      </CardContent>
    </Card>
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
    <section aria-label="Alertas" className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <h2 className="text-sm font-semibold">Alertas</h2>
        {newCount > 0 && <Badge variant="info-light">{newCount === 1 ? "1 nueva" : `${newCount} nuevas`}</Badge>}
      </div>
      {current.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sin alertas vigentes</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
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
                {formatDay(alert.valueDate)} · {alert.horizonDays} días · Sin señal: {REASONS[alert.noSignalReason]}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
