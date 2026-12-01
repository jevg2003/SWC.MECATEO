import { Decimal } from "decimal.js";
import { CoffeeUnitConverter } from "../catalog/converter";
import type { YieldRow } from "../catalog/yield-table";
import { isStructureComplete, type CostConcept, type CostStructure } from "./cost-structure";
import { saleTypeOf, type SaleContract } from "./sale-contract";

const Exact = Decimal.clone({ precision: 34, rounding: Decimal.ROUND_HALF_UP });
const converter = new CoffeeUnitConverter();
/** FR of the published FNC quote (DEC-23). */
const FNC_FR = 94;
const KG_PER_CARGA = "125";

export interface MarketInputs {
  fncFr94?: string;
  kc?: string;
  trm?: string;
  pasillaPrice?: string;
}

export interface PriceInput {
  contract: SaleContract;
  costs: CostStructure;
  fr: number;
  market: MarketInputs;
  yieldRows: readonly YieldRow[];
}

export const MISSING_INPUTS = ["fncFr94", "kc", "trm", "pasillaPrice", "yieldRow"] as const;
export type MissingInput = (typeof MISSING_INPUTS)[number];

export type PriceResult =
  | { status: "MISSING_INPUT"; missing: MissingInput[] }
  | {
      status: "OK" | "NOT_VIABLE" | "INCOMPLETE_STRUCTURE";
      /** Money is COP per carga as text, rounded only here, at the end (DEC-25). */
      pmp: string;
      pmpExact: string;
      pmpCopKg: string;
      salePrice: string;
      pasillaIncome: string;
      grossIncome: string;
      fixedCosts: string;
      pctCosts: string;
      margin: string;
      concepts: { concept: CostConcept["concept"]; amount: string | null }[];
      /** The FR has no table row: pasilla counted as 0 and no band is published for it. */
      yieldRowMissing: boolean;
    };

const money = (value: Decimal) => value.toFixed(0, Decimal.ROUND_HALF_UP);

/** Maximum payable price per carga of 125 kg of dry parchment at `fr`, in the fixed order of plan §5.3. */
export function computeMaxPayablePrice({ contract, costs: companyCosts, fr, market, yieldRows }: PriceInput): PriceResult {
  const { formula } = contract;
  const costs = contract.costs ?? companyCosts;
  const saleType = saleTypeOf(formula);
  const applicable = costs.concepts.filter(
    (c) => c.appliesTo.includes(saleType) && (!c.onlyIfReference || (formula.variant === "INTL_EXCHANGE_PLUS_DIFF" && formula.reference === c.onlyIfReference)),
  );
  const missing = new Set<MissingInput>();
  const need = (name: MissingInput, value: string | undefined): Decimal => {
    if (value === undefined) missing.add(name);
    return new Exact(value ?? 0);
  };

  const rowFor = (target: number) => yieldRows.find((r) => r.fr === target);
  const row = rowFor(fr);
  // The FNC table covers 88-100: a row missing there is a data gap, not a pasilla of 0 (log L11).
  if (!row && fr >= 88 && fr <= 100) missing.add("yieldRow");
  const pasillaKg = new Exact(row?.kgPasilla ?? 0);
  const excKg = new Exact(converter.excelsoKg(KG_PER_CARGA, String(fr)));

  let trm = new Exact(0);
  if (formula.variant === "INTL_EXCHANGE_PLUS_DIFF" && formula.trm.source === "FIXED") trm = new Exact(formula.trm.value);
  else if (formula.variant === "INTL_EXCHANGE_PLUS_DIFF" || applicable.some((c) => c.cost?.mode === "FIXED" && c.cost.unit === "USC_LB_EXC")) {
    trm = need("trm", market.trm);
  }
  /** COP per kg of excelso for each USc/lb. */
  const factor = new Exact("2.20462").times(trm).div(100);

  let salePrice: Decimal;
  switch (formula.variant) {
    case "INTL_EXCHANGE_PLUS_DIFF": {
      const kc = formula.kc.source === "FIXED" ? new Exact(formula.kc.value) : need("kc", market.kc);
      salePrice = excKg.times(kc.plus(formula.differential)).times(factor);
      break;
    }
    case "NAT_FNC_DAY": {
      let fnc = need("fncFr94", market.fncFr94);
      if (fr !== FNC_FR) {
        const baseRow = rowFor(FNC_FR);
        if (!baseRow || !row) missing.add("yieldRow");
        const price = need("pasillaPrice", market.pasillaPrice);
        if (baseRow) {
          const excelsoCopKg = fnc.minus(price.times(baseRow.kgPasilla)).div(baseRow.kgExcelso);
          fnc = excKg.times(excelsoCopKg).plus(price.times(pasillaKg));
        }
      }
      const { mode, value } = formula.adjustment;
      salePrice = mode === "COP_CARGA" ? fnc.plus(value) : fnc.times(new Exact(value).div(100).plus(1));
      break;
    }
    case "NAT_FIXED_PRICE":
      salePrice = new Exact(formula.fixedPrice);
      break;
  }

  let pasillaPrice = new Exact(0);
  if (contract.pasilla === "OWN_PRICE") pasillaPrice = new Exact(contract.pasillaOwnPriceCopKg ?? 0);
  else if (contract.pasilla === "FNC_PRICE" && !pasillaKg.isZero()) pasillaPrice = need("pasillaPrice", market.pasillaPrice);

  if (missing.size > 0) return { status: "MISSING_INPUT", missing: [...missing] };

  const pasillaIncome = pasillaKg.times(pasillaPrice);
  const grossIncome = salePrice.plus(pasillaIncome);
  let fixedCosts = new Exact(0);
  let pctCosts = new Exact(0);
  const concepts = applicable.map(({ concept, cost }) => {
    if (!cost) return { concept, amount: null };
    let amount: Decimal;
    if (cost.mode === "PCT") {
      amount = grossIncome.times(cost.value).div(100);
      pctCosts = pctCosts.plus(amount);
    } else {
      amount = new Exact(cost.value);
      if (cost.unit === "USC_LB_EXC") amount = amount.times(factor).times(excKg);
      if (cost.unit === "COP_KG_PERG") amount = amount.times(KG_PER_CARGA);
      fixedCosts = fixedCosts.plus(amount);
    }
    return { concept, amount: money(amount) };
  });
  const margin = grossIncome.times(costs.marginPct ?? 0).div(100);
  const pmp = grossIncome.minus(fixedCosts).minus(pctCosts).minus(margin);

  return {
    status: !isStructureComplete(costs, saleType) ? "INCOMPLETE_STRUCTURE" : pmp.lte(0) ? "NOT_VIABLE" : "OK",
    pmp: money(pmp),
    pmpExact: pmp.toString(),
    pmpCopKg: pmp.div(KG_PER_CARGA).toFixed(1, Decimal.ROUND_HALF_UP),
    salePrice: money(salePrice),
    pasillaIncome: money(pasillaIncome),
    grossIncome: money(grossIncome),
    fixedCosts: money(fixedCosts),
    pctCosts: money(pctCosts),
    margin: money(margin),
    concepts,
    yieldRowMissing: !row,
  };
}
