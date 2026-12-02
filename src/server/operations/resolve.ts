import { Decimal } from "decimal.js";
import type { CompanyId } from "@/contracts/shared/company";
import type { RowNote } from "@/contracts/operations";
import { SETTING_SCHEMAS } from "@/contracts/settings";
import { CoffeeUnitConverter, UnitError } from "@/core/catalog/converter";
import { unitSchema } from "@/core/catalog/units";
import { UNIT_CATALOG_CODE, type OperationInput } from "@/core/operations/import-row";
import { addDaysToKey, bogotaDateKey, bogotaStartOfDay } from "@/core/time/bogota";
import { companyTypeCodes, listCatalog } from "../db/catalog-repository";
import type { Db } from "../db/client";
import type { NewOperation } from "../db/operations-repository";
import { settingInForce } from "../db/settings-repository";
import { trmForDate } from "../db/trm-repository";

export type ResolvedRow = Omit<NewOperation, "createdBy" | "companyId">;
export type Resolution = { ok: true; row: ResolvedRow; warnings: RowNote[] } | { ok: false; issues: RowNote[] };

const canonical = (value: string) => new Decimal(value).toFixed();
const normalizeName = (name: string) => name.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase().replace(/\s+/g, " ").trim();

/** DEC-07: `id_externo` when it comes; otherwise the fields that identify the operation. */
function dedupeKeyOf(input: OperationInput, kg: string): string {
  if (input.id_externo) return `id:${input.id_externo}`;
  const fields = [input.fecha, input.tipo_operacion, input.tipo_cafe, canonical(kg), canonical(input.precio_unitario), input.moneda, normalizeName(input.contraparte)];
  return `f:${JSON.stringify(fields)}`;
}

/** Checks a parsed row against the catalog and fills what DEC-07 takes by default. One instance per request. */
export async function createResolver(db: Db, companyId: CompanyId, now = new Date()) {
  const catalog = await listCatalog(db);
  const handled = await companyTypeCodes(db, companyId);
  const converter = new CoffeeUnitConverter(unitSchema.array().parse(catalog.units.filter((u) => u.active)));
  const today = bogotaDateKey(now);
  const baseFrs = new Map<string, string>();
  const trms = new Map<string, string | null>();

  async function baseFr(date: string) {
    let fr = baseFrs.get(date);
    if (!fr) {
      const stored = await settingInForce(db, companyId, "yield.base", bogotaStartOfDay(addDaysToKey(date, 1)));
      fr = SETTING_SCHEMAS["yield.base"].parse(stored ?? {}).baseFr;
      baseFrs.set(date, fr);
    }
    return fr;
  }

  async function trmInForce(date: string) {
    if (!trms.has(date)) trms.set(date, (await trmForDate(db, date))?.value ?? null);
    return trms.get(date) ?? null;
  }

  /** `currentType` lets an edit keep a coffee type that was deactivated afterwards. */
  return async function resolve(input: OperationInput, currentType?: string): Promise<Resolution> {
    const issues: RowNote[] = [];
    const warnings: RowNote[] = [];
    if (input.fecha > today) issues.push({ column: "fecha", reason: "La fecha no puede ser futura" });
    const type = catalog.coffeeTypes.find((t) => t.code === input.tipo_cafe);
    if (!type) issues.push({ column: "tipo_cafe", reason: "No existe en el catálogo" });
    else if (!type.active && type.code !== currentType) issues.push({ column: "tipo_cafe", reason: "El tipo de café está inactivo" });
    else if (!handled.has(type.code) && type.code !== currentType) issues.push({ column: "tipo_cafe", reason: "La empresa no maneja este tipo de café" });

    let kg = "";
    try {
      kg = converter.toKg(input.cantidad, UNIT_CATALOG_CODE[input.unidad], input.tipo_cafe).toFixed();
    } catch (error) {
      if (!(error instanceof UnitError)) throw error;
      issues.push({ column: "unidad", reason: error.message });
    }

    let fr = input.factor_rendimiento;
    if (!fr) {
      fr = await baseFr(input.fecha);
      warnings.push({ column: "factor_rendimiento", reason: `Se usa el FR base ${fr}` });
    }

    let trm: string | null = input.trm || null;
    if (!trm && input.tipo_venta === "INTERNACIONAL") {
      trm = await trmInForce(input.fecha);
      if (trm) warnings.push({ column: "trm", reason: `Se usa la TRM vigente ${trm}` });
      else issues.push({ column: "trm", reason: "No hay TRM vigente para esa fecha; indíquela" });
    }

    if (issues.length > 0) return { ok: false, issues };
    return {
      ok: true,
      warnings,
      row: {
        date: input.fecha,
        operationType: input.tipo_operacion,
        coffeeType: input.tipo_cafe,
        quantity: input.cantidad,
        unit: input.unidad,
        kg,
        fr,
        frSource: input.factor_rendimiento ? "row" : "base",
        yieldVersion: catalog.yieldTable?.version ?? null,
        unitPrice: input.precio_unitario,
        currency: input.moneda,
        priceUnit: input.unidad_precio,
        counterparty: input.contraparte,
        saleType: input.tipo_venta || null,
        kcUscLb: input.bolsa_usc_lb || null,
        differentialUscLb: input.diferencial_usc_lb || null,
        trm,
        cupScore: input.puntaje_taza || null,
        externalId: input.id_externo || null,
        supportDocument: input.documento_soporte || null,
        notes: input.observaciones || null,
        dedupeKey: dedupeKeyOf(input, kg),
      },
    };
  };
}
