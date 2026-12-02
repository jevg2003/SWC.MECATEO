import type { PricingDetail } from "@/contracts/pricing-admin";
import type { CostConcept } from "@/core/pricing/cost-structure";
import type { MissingInput } from "@/core/pricing/pmp";

// Administrator-only texts: this module must only be reachable from the lazily loaded admin view.

export const CONCEPT_LABELS: Record<CostConcept["concept"], string> = {
  PLANT_TRANSPORT: "Transporte a planta",
  MILLING: "Trilla",
  BAGS: "Sacos",
  SAMPLING: "Muestreo y análisis",
  PORT_TRANSPORT: "Transporte a puerto",
  EXPORT_LOGISTICS: "Logística de exportación",
  FINANCING: "Financiación",
  LEVY: "Contribución cafetera",
  COMMISSION: "Comisiones",
  CERTIFICATION: "Certificaciones",
  OTHER: "Otro",
};

export const MISSING_LABELS: Record<MissingInput, string> = {
  fncFr94: "precio FNC",
  kc: "cierre del contrato C",
  trm: "TRM",
  pasillaPrice: "precio de la pasilla",
  yieldRow: "fila de la tabla de rendimiento",
};

const cop = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });
export const amount = (value: string) => `$${cop.format(Number(value))}`;

export function ResultSummary({ result }: { result: PricingDetail["rows"][number]["result"] }) {
  if (result.status === "MISSING_INPUT") return <p className="text-sm">Faltan datos: {result.missing.map((m) => MISSING_LABELS[m]).join(", ")}</p>;
  const lines: [string, string][] = [
    ["Precio de venta", result.salePrice],
    ["Pasilla", result.pasillaIncome],
    ["Ingreso bruto", result.grossIncome],
    ...result.concepts.map((c): [string, string] => [CONCEPT_LABELS[c.concept], c.amount ?? ""]),
    ["Costos fijos", result.fixedCosts],
    ["Porcentajes sobre ingreso", result.pctCosts],
    ["Margen", result.margin],
  ];
  return (
    <div className="flex flex-col gap-1 text-sm">
      <p className="text-base font-semibold">
        Precio máximo pagable: {amount(result.pmp)} por carga ({amount(result.pmpCopKg)} por kg)
      </p>
      {result.status === "NOT_VIABLE" && <p>No viable</p>}
      {result.status === "INCOMPLETE_STRUCTURE" && <p>Estructura de costos incompleta: no se publica la banda.</p>}
      {result.yieldRowMissing && <p>Sin fila en la tabla de rendimiento: pasilla 0 y sin banda.</p>}
      <dl className="grid max-w-md grid-cols-[1fr_auto] gap-x-4">
        {lines.map(([label, value], index) => (
          <div key={`${label}-${index}`} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-end tabular-nums">{value ? amount(value) : "Pendiente"}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
