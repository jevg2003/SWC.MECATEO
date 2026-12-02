"use client";

import { useQuery } from "@tanstack/react-query";
import { SectionHeader } from "@/components/layouts/section-header";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { fetchContracts, fetchDetail } from "./admin-api";
import { ResultSummary } from "./admin-labels";
import { ContractForm } from "./contract-form";
import { CostsForm } from "./costs-form";

export type AdminPart = "calculo" | "contratos" | "costos";

/** Administrator view of one tab: calculated value, contracts or costs (F4-4). */
export default function AdminView({ part }: { part: AdminPart }) {
  const detail = useQuery({ queryKey: ["pricing.admin", "detail"], queryFn: fetchDetail, enabled: part === "calculo" });
  const setup = useQuery({ queryKey: ["pricing.admin", "contracts"], queryFn: fetchContracts, enabled: part !== "calculo" });
  const error = detail.error ?? setup.error;

  return (
    <div className="flex flex-col gap-6">
      <Alert>
        <AlertTitle>fórmula no validada con caso real</AlertTitle>
      </Alert>
      {error && <p role="alert">{error.message}</p>}
      {part === "calculo" && (
        <section aria-label="Precio calculado" className="flex flex-col">
          <SectionHeader
            title={`Precio calculado${detail.data?.valueDate ? ` (${detail.data.valueDate})` : ""}`}
            description="Lo más que se puede pagar por carga con cada contrato activo."
          />
          {detail.data?.rows.length === 0 && <p className="text-sm">Aún no hay cálculos: active un contrato y cargue el precio del día.</p>}
          {detail.data?.rows.map((row) => (
            <article key={`${row.contractId}-${row.fr}`} className="flex flex-col gap-1 border-t py-3">
              <h3 className="font-medium">
                {row.contractName} · FR {row.fr}
                {row.isBandReference ? " · contrato de referencia" : ""}
              </h3>
              <p className="text-xs text-muted-foreground">
                Contrato v{row.contractVersion}, {row.ownCosts ? "costos propios del contrato" : `costos v${row.costVersion}`}, cotizaciones{" "}
                {Object.entries(row.quoteVersions)
                  .map(([indicator, version]) => `${indicator} v${version}`)
                  .join(", ") || "ninguna"}
              </p>
              <ResultSummary result={row.result} />
            </article>
          ))}
        </section>
      )}
      {part === "contratos" && setup.data && <ContractForm contracts={setup.data.contracts} companyCosts={setup.data.costs.value} />}
      {/* No key by version: remounting would erase the "Costos guardados" answer. */}
      {part === "costos" && setup.data && <CostsForm costs={setup.data.costs} />}
    </div>
  );
}
