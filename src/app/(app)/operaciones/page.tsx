import type { Metadata } from "next";
import { OperacionesView } from "@/features/operaciones/operaciones-view";

export const metadata: Metadata = { title: "Operaciones" };

export default function OperacionesPage() {
  return <OperacionesView />;
}
