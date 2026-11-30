import type { Metadata } from "next";
import { AlertsZone } from "@/features/alertas/alerts-zone";
import { MercadoView } from "@/features/mercado/mercado-view";

export const metadata: Metadata = { title: "Mercado" };

export default function MercadoPage() {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-4">
      <h1 className="shrink-0 text-xl font-semibold tracking-tight">Mercado</h1>
      <AlertsZone />
      <MercadoView />
    </div>
  );
}
