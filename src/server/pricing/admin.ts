import { and, desc, eq, max } from "drizzle-orm";
import type { z } from "zod";
import type { CompanyId } from "@/contracts/shared/company";
import { priceResultSchema, type ContractPreview, type Contracts, type PricingDetail, type saveContractInput } from "@/contracts/pricing-admin";
import { AppError } from "@/contracts/shared/errors";
import type { CostStructure } from "@/core/pricing/cost-structure";
import type { MissingInput } from "@/core/pricing/pmp";
import type { SaleContract } from "@/core/pricing/sale-contract";
import { bogotaDateKey } from "@/core/time/bogota";
import { companyTypeCodes } from "../db/catalog-repository";
import type { Db } from "../db/client";
import { auditLog } from "../db/schema";
import { insertContract, insertCosts, latestContracts, latestCosts, latestQuoteDay } from "./repository";
import { pmpResult } from "./schema";
import { computeFor, computeSnapshot, loadPricingData, lowestOf, publishBands, referenceCandidates } from "./snapshot";

const LABELS: Record<MissingInput, string> = {
  fncFr94: "precio FNC",
  kc: "cierre del contrato C",
  trm: "TRM",
  pasillaPrice: "precio de la pasilla",
  yieldRow: "fila de la tabla de rendimiento",
};

export async function listContracts(db: Db, companyId: CompanyId): Promise<Contracts> {
  const contracts = await latestContracts(db, companyId);
  return {
    contracts: contracts
      .map((c) => ({ contractId: c.contractId, version: c.version, validFrom: c.validFrom.toISOString(), editedBy: c.editedBy, value: c.value }))
      .sort((a, b) => a.value.name.localeCompare(b.value.name, "es")),
    costs: await latestCosts(db, companyId),
  };
}

/** Example calculation with the data of the latest loaded day (DEC-02). */
export async function previewContract(db: Db, companyId: CompanyId, contract: SaleContract, now: Date): Promise<ContractPreview> {
  const today = bogotaDateKey(now);
  const valueDate = (await latestQuoteDay(db, today)) ?? today;
  const data = await loadPricingData(db, companyId, valueDate);
  return { valueDate, rows: data.publishedFr.map((fr) => ({ fr, result: computeFor(data, contract, fr) })) };
}

async function recompute(db: Db, companyId: CompanyId, now: Date) {
  const day = await latestQuoteDay(db, bogotaDateKey(now));
  if (!day) return;
  await computeSnapshot(db, companyId, day);
  // A contract or cost completed after 17:00 would otherwise wait for a job nobody sends; no-op earlier in the day.
  await publishBands(db, companyId, day, now);
}

/** Must run inside a transaction. A contract with a missing input is never activated (F4-2). */
export async function saveContract(db: Db, companyId: CompanyId, input: z.infer<typeof saveContractInput>, actor: string, now: Date) {
  const handled = await companyTypeCodes(db, companyId);
  if (!handled.has(input.contract.coffeeType)) throw new AppError("NOT_FOUND", "La empresa no maneja este tipo de café");
  if (input.contract.active) {
    const { rows } = await previewContract(db, companyId, input.contract, now);
    const missing = [...new Set(rows.flatMap((r) => (r.result.status === "MISSING_INPUT" ? r.result.missing : [])))];
    // A published FR without a table row only blocks when no FR at all can be computed.
    if (missing.some((m) => m !== "yieldRow") || rows.every((r) => r.result.status === "MISSING_INPUT")) {
      throw new AppError("CONFLICT", `No se puede activar, falta: ${missing.map((m) => LABELS[m]).join(", ")}`, { missing });
    }
  }
  const { before, ...saved } = await insertContract(db, companyId, input.contractId, input.contract, actor);
  await db.insert(auditLog).values({ companyId, actor, action: "contract.save", entity: `contract:${saved.contractId}`, before, after: input.contract });
  await recompute(db, companyId, now);
  return saved;
}

/** Must run inside a transaction. */
export async function saveCosts(db: Db, companyId: CompanyId, costs: CostStructure, actor: string, now: Date) {
  const before = await latestCosts(db, companyId);
  const version = await insertCosts(db, companyId, costs, actor);
  await db.insert(auditLog).values({ companyId, actor, action: "costs.save", entity: "cost_structure", before: before.value, after: costs });
  await recompute(db, companyId, now);
  return { version };
}

/** Latest calculation of every active contract and FR, on the latest calculated day. */
export async function pricingDetail(db: Db, companyId: CompanyId): Promise<PricingDetail> {
  const [last] = await db.select({ day: max(pmpResult.valueDate) }).from(pmpResult).where(eq(pmpResult.companyId, companyId));
  const valueDate = last?.day ?? null;
  if (!valueDate) return { valueDate: null, formulaValidated: false, rows: [] };

  const contracts = new Map((await latestContracts(db, companyId)).filter((c) => c.value.active).map((c) => [c.contractId, c]));
  const stored = await db
    .selectDistinctOn([pmpResult.contractId, pmpResult.fr])
    .from(pmpResult)
    .where(and(eq(pmpResult.companyId, companyId), eq(pmpResult.valueDate, valueDate)))
    .orderBy(pmpResult.contractId, pmpResult.fr, desc(pmpResult.computedAt));
  const rows = stored.flatMap((row) => {
    const contract = contracts.get(row.contractId);
    return contract ? [{ row, contract, result: priceResultSchema.parse(row.result) }] : [];
  });

  const references = new Set(
    [...Map.groupBy(rows, (r) => `${r.contract.value.coffeeType}|${r.row.fr}`).values()].flatMap((group) => {
      const computed = referenceCandidates(group).flatMap((r) => (r.result.status === "MISSING_INPUT" ? [] : [{ id: r.row.id, result: r.result }]));
      return lowestOf(computed)?.id ?? [];
    }),
  );

  return {
    valueDate,
    formulaValidated: false,
    rows: rows.map(({ row, contract, result }) => ({
      contractId: row.contractId,
      contractName: contract.value.name,
      contractVersion: row.contractVersion,
      costVersion: row.costVersion,
      // The result is of this contract version, not of the latest one.
      ownCosts: contract.value.costs !== null,
      coffeeType: row.coffeeType,
      fr: row.fr,
      isBandReference: references.has(row.id),
      quoteVersions: row.quoteVersions as Record<string, number>,
      computedAt: row.computedAt.toISOString(),
      result,
    })),
  };
}
