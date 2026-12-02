import type { Metadata } from "next";
import { PageTabs } from "@/components/shell/page-tabs";
import { AlertsZone } from "@/features/alertas/alerts-zone";
import { HistoryView } from "@/features/historial/history-view";
import { MercadoView } from "@/features/mercado/mercado-view";

export const metadata: Metadata = { title: "Mercado" };

export default function MercadoPage() {
  return (
    <PageTabs
      tour="mercado"
      title="Mercado"
      description="Los tres precios que mueven el negocio hoy, qué indican las alertas y cómo se han comportado."
      tabs={[
        {
          value: "grafico",
          label: "Gráfico",
          content: (
            <div className="flex flex-col gap-6">
              <AlertsZone />
              <MercadoView />
            </div>
          ),
        },
        { value: "historico", label: "Histórico", content: <HistoryView part="history" /> },
        { value: "estacionalidad", label: "Estacionalidad", content: <HistoryView part="seasonality" /> },
      ]}
    />
  );
}
