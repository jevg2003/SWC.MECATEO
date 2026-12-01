import type { Metadata } from "next";
import { OperacionesView } from "@/features/operaciones/operaciones-view";

export const metadata: Metadata = { title: "Operaciones" };

export default function OperacionesPage() {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-4">
      <h1 className="shrink-0 text-xl font-semibold tracking-tight">Operaciones</h1>
      <OperacionesView />
    </div>
  );
}
