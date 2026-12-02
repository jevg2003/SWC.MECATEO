import type { Metadata } from "next";
import { CompetenciaView } from "@/features/competencia/competencia-view";
import { currentRole } from "@/server/current-role";

export const metadata: Metadata = { title: "Competencia" };

export default async function CompetenciaPage() {
  const role = await currentRole();
  return <CompetenciaView isAdmin={role === "ADMIN"} />;
}
