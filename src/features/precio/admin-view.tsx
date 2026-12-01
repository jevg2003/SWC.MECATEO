"use client";

import { useQuery } from "@tanstack/react-query";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { fetchContracts, fetchDetail } from "./admin-api";
import { ResultSummary } from "./admin-labels";
import { ContractForm } from "./contract-form";
import { CostsForm } from "./costs-form";

/** Administrator view: value, breakdown, reference contract and versions (F4-4). */
export default function AdminView() {
  const detail = useQuery({ queryKey: ["pricing.admin", "detail"], queryFn: fetchDetail });
  const setup = useQuery({ queryKey: ["pricing.admin", "contracts"], queryFn: fetchContracts });
  const error = detail.error ?? setup.error;

  return (
    <div className="flex flex-col gap-6">
      <Alert>
        <AlertTitle>fórmula no validada con caso real</AlertTitle>
      </Alert>
      {error && <p role="alert">{error.message}</p>}
      <section aria-label="Precio calculado" className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Precio calculado{detail.data?.valueDate ? ` (${detail.data.valueDate})` : ""}</h2>
        {detail.data?.rows.length === 0 && <p className="text-sm">Aún no hay cálculos: active un contrato y cargue el precio del día.</p>}
        {detail.data?.rows.map((row) => (
          <article key={`${row.contractId}-${row.fr}`} className="flex flex-col gap-1">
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
      {setup.data && (
        <>
          <ContractForm contracts={setup.data.contracts} companyCosts={setup.data.costs.value} />
          {/* No key by version: remounting would erase the "Costos guardados" answer. */}
          <CostsForm costs={setup.data.costs} />
        </>
      )}
    </div>
  );
}
