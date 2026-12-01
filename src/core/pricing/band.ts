import { Decimal } from "decimal.js";

/** L = floor(PMP / S) × S: a grid anchored at multiples of S, never centred on the PMP (11 DEC-05). */
export const bandLow = (pmpExact: string, step: number): number => new Decimal(pmpExact).div(step).floor().times(step).toNumber();

export const toBand = (low: number, step: number) => ({
  lowCopCarga: low,
  highCopCarga: low + step,
  lowCopKg: new Decimal(low).div(125).toNumber(),
  highCopKg: new Decimal(low + step).div(125).toNumber(),
});

/** The cuts are band edges, so the light says nothing the band does not (11 DEC-05). */
export function trafficLight(price: string, low: number, step: number): "GREEN" | "YELLOW" | "RED" {
  const p = new Decimal(price);
  if (p.lte(low - step)) return "GREEN";
  return p.lte(low) ? "YELLOW" : "RED";
}
