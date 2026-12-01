import { costStructureSchema, type CostStructure } from "@/core/pricing/cost-structure";
import { saleContractSchema, type SaleContract } from "@/core/pricing/sale-contract";
import type { TxContext } from "../db/client";
import { saveQuoteVersion } from "../db/quote-repository";

/** Monday, business day. */
export const DAY = "2026-11-30";
/** `at("17:00")` is that Bogota time of DAY. */
export const at = (time: string) => new Date(`${DAY}T${time}:00-05:00`);

/** Empty pricing and market data inside the test transaction. */
/** Test files share these tables inside open transactions: they take turns, or Postgres reports deadlocks. */
const takeTurn = (tx: TxContext) => tx.executeSql("select pg_advisory_xact_lock(hashtext('test:market'))");

export async function emptyPricing(tx: TxContext): Promise<void> {
  await takeTurn(tx);
  for (const table of ["user_band", "pmp_result", "sale_contract", "cost_structure", "quote", "trm_rate"]) await tx.executeSql(`delete from ${table}`);
  await tx.executeSql("delete from company_setting where key = 'pricing.band'");
}

export async function seedMarket(tx: TxContext, values: { fnc?: string; kc?: string; trm?: string | null } = {}): Promise<void> {
  await takeTurn(tx);
  const lines = [
    ["FNC_FR94", values.fnc ?? "2130000", "COP/carga"],
    ["KC_CLOSE", values.kc ?? "268.20", "USc/lb"],
    ["FNC_PASILLA", "12000", "COP/kg"],
  ] as const;
  for (const [indicator, value, unit] of lines) await saveQuoteVersion(tx.db, { indicator, valueDate: DAY, value, unit, source: "manual" });
  if (values.trm !== null) await tx.executeSql("insert into trm_rate (valid_from, valid_to, value) values ($1, $1, $2) on conflict do nothing", [DAY, values.trm ?? "3497"]);
}

const base = { coffeeType: "pergamino_seco", pasillaOwnPriceCopKg: null, active: true, isReference: false };

/** The `11` DEC-02 examples: PMP 1.920.819 (international) and 1.987.847 (national, with its own costs). */
export const intlContract: SaleContract = saleContractSchema.parse({
  ...base,
  name: "CANARY-CONTRACT",
  pasilla: "FNC_PRICE",
  formula: { variant: "INTL_EXCHANGE_PLUS_DIFF", differential: "26.3", reference: "FOB", kc: { source: "CLOSE_OF_DAY" }, trm: { source: "OF_DAY" } },
});
export const nationalContract: SaleContract = saleContractSchema.parse({
  ...base,
  name: "CANARY-NATIONAL",
  pasilla: "ZERO",
  formula: { variant: "NAT_FNC_DAY", adjustment: { mode: "COP_CARGA", value: "0" } },
});

const both = ["INTERNATIONAL", "NATIONAL"];
export const exampleCosts = (marginPct: string | null = "5"): CostStructure =>
  costStructureSchema.parse({
    concepts: [
      { concept: "OTHER", appliesTo: ["INTERNATIONAL"], cost: { mode: "FIXED", value: "22.0", unit: "USC_LB_EXC" } },
      { concept: "PLANT_TRANSPORT", appliesTo: ["NATIONAL"], cost: { mode: "FIXED", value: "2", unit: "USC_LB_EXC" } },
      { concept: "COMMISSION", appliesTo: both, cost: { mode: "PCT", value: "1" } },
    ],
    marginPct,
  });
