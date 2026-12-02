import type { Metadata } from "next";
import { PageTabs } from "@/components/shell/page-tabs";
import { HealthStrip } from "@/features/salud/health-strip";
import { PrecioScreen } from "@/features/precio/precio-screen";
import { currentRole } from "@/server/current-role";

export const metadata: Metadata = { title: "Precio máximo" };

export default async function PrecioPage() {
  const isAdmin = (await currentRole()) === "ADMIN";
  return (
    <PageTabs
      tour="precio"
      title="Precio máximo pagable"
      description={
        isAdmin
          ? "Lo más que se puede pagar por una carga de café sin perder el margen, según el contrato de venta, los costos y el mercado de hoy."
          : "Hasta cuánto puede pagar hoy por una carga de café, según el mercado."
      }
      tabs={[
        {
          value: "consulta",
          label: "Consulta",
          content: (
            <div className="flex flex-col gap-4">
              <HealthStrip />
              <PrecioScreen isAdmin={isAdmin} />
            </div>
          ),
        },
        { value: "calculo", label: "Cálculo", hidden: !isAdmin, content: <PrecioScreen isAdmin={isAdmin} part="calculo" /> },
        { value: "contratos", label: "Contratos", hidden: !isAdmin, content: <PrecioScreen isAdmin={isAdmin} part="contratos" /> },
        { value: "costos", label: "Costos", hidden: !isAdmin, content: <PrecioScreen isAdmin={isAdmin} part="costos" /> },
      ]}
    />
  );
}
