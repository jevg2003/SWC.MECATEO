import { redirect } from "next/navigation";
import { currentRole } from "@/server/current-role";
import { ConfiguracionTabs } from "./configuracion-tabs";

export default async function ConfiguracionPage() {
  if ((await currentRole()) !== "ADMIN") redirect("/mercado");
  return <ConfiguracionTabs />;
}
