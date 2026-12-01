import type { Metadata } from "next";
import { CompetenciaView } from "@/features/competencia/competencia-view";
import { currentRole } from "@/server/current-role";

export const metadata: Metadata = { title: "Competencia" };

export default async function CompetenciaPage() {
  const role = await currentRole();
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-4">
      <h1 className="shrink-0 text-xl font-semibold tracking-tight">Competencia</h1>
      <CompetenciaView isAdmin={role === "ADMIN"} />
    </div>
  );
}
