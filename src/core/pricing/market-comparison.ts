import { Decimal } from "decimal.js";

/** Kilograms behind one price unit; USC_LB prices are US cents per pound. */
const KG_PER = { CARGA: "125", KG: "1", ARROBA: "12.5", LB: "0.45359237", USC_LB: "0.45359237" } as const;
export type PriceUnit = keyof typeof KG_PER;

export interface PricedLot {
  kg: string;
  unitPrice: string;
  priceUnit: PriceUnit;
  currency: "COP" | "USD";
  trm: string | null;
}

/** Pesos per carga of 125 kg; null when a dollar price has no TRM. */
export function copPerCarga({ unitPrice, priceUnit, currency, trm }: Omit<PricedLot, "kg">): Decimal | null {
  if (currency === "USD" && trm === null) return null;
  const price = new Decimal(unitPrice).div(priceUnit === "USC_LB" ? 100 : 1).times(currency === "USD" ? trm! : 1);
  return price.div(KG_PER[priceUnit]).times(125);
}

const percentOver = (value: Decimal | null, reference: Decimal | null) =>
  value && reference && !reference.isZero() ? value.minus(reference).div(reference).times(100).toFixed(1) : null;

export const average = (values: readonly Decimal[]) => (values.length === 0 ? null : values.reduce((sum, v) => sum.plus(v)).div(values.length));

/** Own average price, weighted by kilograms, and how far it is above (+) or below (-) each reference. */
export function summarize(lots: readonly PricedLot[], fnc: Decimal | null, competitors: Decimal | null) {
  let kg = new Decimal(0);
  let weighted = new Decimal(0);
  let count = 0;
  for (const lot of lots) {
    const price = copPerCarga(lot);
    if (!price) continue;
    count++;
    kg = kg.plus(lot.kg);
    weighted = weighted.plus(price.times(lot.kg));
  }
  // Compared on the rounded pesos that are shown.
  const avg = kg.isZero() ? null : weighted.div(kg).toDecimalPlaces(0);
  return {
    count,
    excluded: lots.length - count,
    kg: kg.toFixed(),
    avgCopCarga: avg?.toFixed() ?? null,
    vsFncPct: percentOver(avg, fnc),
    vsCompetitorsPct: percentOver(avg, competitors),
  };
}
