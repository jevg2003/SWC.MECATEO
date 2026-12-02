import type { ProposalKind } from "@/contracts/proposals";

export type Row = { label: string; value: string };

const UNIT_NAMES: Record<string, string> = { KG: "kg", CARGA: "carga", ARROBA: "arroba", SACO_70: "saco de 70 kg", LB: "libra", USC_LB: "USc por libra" };
const SALE_LABELS: Record<string, string> = { INTERNACIONAL: "Internacional", NACIONAL: "Nacional" };
const unit = (code: unknown) => UNIT_NAMES[String(code)] ?? String(code);

const str = (value: unknown) => (typeof value === "string" ? value : "");
/** Fields in the order a person reads them; an empty one is left out. */
const keep = (rows: Row[]) => rows.filter((row) => row.value !== "");

/**
 * The stored payload of a proposal, in words. The payload was validated before it was stored, so the
 * fields are read as plain values here; `competitorName` comes from the company's own competitors.
 */
export function describeProposal(kind: ProposalKind, payload: unknown, competitorName?: string): Row[] {
  const p = (payload ?? {}) as Record<string, unknown>;
  switch (kind) {
    case "operation":
      return keep([
        { label: "Operación", value: p.tipo_operacion === "VENTA" ? "Venta" : "Compra" },
        { label: "Fecha", value: str(p.fecha) },
        { label: "Café", value: str(p.tipo_cafe) },
        { label: "Cantidad", value: `${str(p.cantidad)} ${unit(p.unidad)}` },
        { label: "Factor de rendimiento", value: str(p.factor_rendimiento) },
        { label: "Precio", value: `${str(p.precio_unitario)} ${str(p.moneda)} por ${unit(p.unidad_precio)}` },
        { label: "Contraparte", value: str(p.contraparte) },
        { label: "Tipo de venta", value: SALE_LABELS[str(p.tipo_venta)] ?? "" },
      ]);
    case "competitor_price":
      return keep([
        { label: "Competidor", value: competitorName ?? "Competidor sin nombre" },
        { label: "Fecha del dato", value: str(p.date) },
        { label: "Café", value: str(p.coffeeType) },
        { label: "Precio", value: `${str(p.price)} COP por ${unit(p.unit)}` },
        { label: "Punto de compra", value: str(p.point) },
        { label: "Factor de rendimiento", value: str(p.fr) },
        { label: "Fuente", value: str(p.sourceUrl) },
      ]);
    case "contract": {
      const contract = (p.contract ?? {}) as Record<string, unknown>;
      return keep([
        { label: "Contrato", value: str(contract.name) },
        { label: "Café", value: str(contract.coffeeType) },
        { label: "Cliente", value: str(contract.counterparty) },
        { label: "Estado", value: contract.active === true ? "Activo" : "Inactivo" },
        { label: "Acción", value: p.contractId ? "Nueva versión de un contrato existente" : "Contrato nuevo" },
      ]);
    }
    case "costs": {
      const costs = ((p.costs ?? {}) as { marginPct?: unknown; concepts?: unknown[] });
      return keep([
        { label: "Margen mínimo", value: typeof costs.marginPct === "string" ? `${costs.marginPct} %` : "Pendiente" },
        { label: "Conceptos de costo", value: String(costs.concepts?.length ?? 0) },
      ]);
    }
  }
}
