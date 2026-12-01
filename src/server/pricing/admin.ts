import { desc, eq, max } from "drizzle-orm";
import type { z } from "zod";
import { priceResultSchema, type ContractPreview, type Contracts, type PricingDetail, type saveContractInput } from "@/contracts/pricing-admin";
import { AppError } from "@/contracts/shared/errors";
import type { CostStructure } from "@/core/pricing/cost-structure";
import type { MissingInput } from "@/core/pricing/pmp";
import type { SaleContract } from "@/core/pricing/sale-contract";
import { bogotaDateKey } from "@/core/time/bogota";
import { listCatalog } from "../db/catalog-repository";
import type { Db } from "../db/client";
import { auditLog } from "../db/schema";
import { insertContract, insertCosts, latestContracts, latestCosts, latestQuoteDay } from "./repository";
import { pmpResult } from "./schema";
import { computeFor, computeSnapshot, loadPricingData, lowestOf, referenceCandidates } from "./snapshot";

const LABELS: Record<MissingInput, string> = {
  fncFr94: "precio FNC",
  kc: "cierre del contrato C",
  trm: "TRM",
  pasillaPrice: "precio de la pasilla",
  yieldRow: "fila de la tabla de rendimiento",
};

export async function listContracts(db: Db): Promise<Contracts> {
  const contracts = await latestContracts(db);
  return {
    contracts: contracts
      .map((c) => ({ contractId: c.contractId, version: c.version, validFrom: c.validFrom.toISOString(), editedBy: c.editedBy, value: c.value }))
      .sort((a, b) => a.value.name.localeCompare(b.value.name, "es")),
    costs: await latestCosts(db),
  };
}

/** Example calculation with the data of the latest loaded day (DEC-02). */
export async function previewContract(db: Db, contract: SaleContract, now: Date): Promise<ContractPreview> {
  const today = bogotaDateKey(now);
  const valueDate = (await latestQuoteDay(db, today)) ?? today;
  const data = await loadPricingData(db, valueDate);
  return { valueDate, rows: data.publishedFr.map((fr) => ({ fr, result: computeFor(data, contract, fr) })) };
}

async function recompute(db: Db, now: Date) {
  const day = await latestQuoteDay(db, bogotaDateKey(now));
  if (day) await computeSnapshot(db, day);
}

/** Must run inside a transaction. A contract with a missing input is never activated (F4-2). */
export async function saveContract(db: Db, input: z.infer<typeof saveContractInput>, actor: string, now: Date) {
  const { coffeeTypes } = await listCatalog(db);
  if (!coffeeTypes.some((t) => t.code === input.contract.coffeeType)) throw new AppError("NOT_FOUND", "El tipo de café no existe");
  if (input.contract.active) {
    const { rows } = await previewContract(db, input.contract, now);
    const missing = [...new Set(rows.flatMap((r) => (r.result.status === "MISSING_INPUT" ? r.result.missing : [])))];
    // A published FR without a table row only blocks when no FR at all can be computed.
    if (missing.some((m) => m !== "yieldRow") || rows.every((r) => r.result.status === "MISSING_INPUT")) {
      throw new AppError("CONFLICT", `No se puede activar, falta: ${missing.map((m) => LABELS[m]).join(", ")}`, { missing });
    }
  }
  const { before, ...saved } = await insertContract(db, input.contractId, input.contract, actor);
  await db.insert(auditLog).values({ actor, action: "contract.save", entity: `contract:${saved.contractId}`, before, after: input.contract });
  await recompute(db, now);
  return saved;
}

/** Must run inside a transaction. */
export async function saveCosts(db: Db, costs: CostStructure, actor: string, now: Date) {
  const before = await latestCosts(db);
  const version = await insertCosts(db, costs, actor);
  await db.insert(auditLog).values({ actor, action: "costs.save", entity: "cost_structure", before: before.value, after: costs });
  await recompute(db, now);
  return { version };
}

/** Latest calculation of every active contract and FR, on the latest calculated day. */
export async function pricingDetail(db: Db): Promise<PricingDetail> {
  const [last] = await db.select({ day: max(pmpResult.valueDate) }).from(pmpResult);
  const valueDate = last?.day ?? null;
  if (!valueDate) return { valueDate: null, formulaValidated: false, rows: [] };

  const contracts = new Map((await latestContracts(db)).filter((c) => c.value.active).map((c) => [c.contractId, c]));
  const stored = await db
    .selectDistinctOn([pmpResult.contractId, pmpResult.fr])
    .from(pmpResult)
    .where(eq(pmpResult.valueDate, valueDate))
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
      coffeeType: row.coffeeType,
      fr: row.fr,
      isBandReference: references.has(row.id),
      quoteVersions: row.quoteVersions as Record<string, number>,
      computedAt: row.computedAt.toISOString(),
      result,
    })),
  };
}
