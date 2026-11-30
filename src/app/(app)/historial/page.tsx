import type { Metadata } from "next";
import { HistoryView } from "@/features/historial/history-view";

export const metadata: Metadata = { title: "Historial" };

export default function HistorialPage() {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-4">
      <h1 className="shrink-0 text-xl font-semibold tracking-tight">Historial</h1>
      <HistoryView />
    </div>
  );
}
