import { Decimal } from "decimal.js";
import { DEFAULT_UNITS, positiveDecimal, type Unit } from "./units";
import { frSchema, type YieldRow } from "./yield-table";

const Exact = Decimal.clone({ precision: 34, rounding: Decimal.ROUND_HALF_UP });
type Amount = Decimal | string;

const amount = (value: Amount) => new Exact(positiveDecimal.parse(value.toString()));
const factor = (fr: string) => new Exact(frSchema.parse(fr));

export class UnitError extends Error {}

/** Unit and yield conversions of coffee (DEC-03). No intermediate rounding: callers round at the end. */
export class CoffeeUnitConverter {
  constructor(private readonly units: readonly Unit[] = DEFAULT_UNITS) {}

  private kgPerUnit(unitCode: string, coffeeType: string): Decimal {
    const unit = this.units.find((u) => u.code === unitCode);
    if (!unit) throw new UnitError(`Unidad desconocida: ${unitCode}`);
    if (unit.onlyCoffeeType && unit.onlyCoffeeType !== coffeeType) {
      throw new UnitError(`La unidad «${unit.name}» solo aplica a ${unit.onlyCoffeeType}`);
    }
    return amount(unit.kgPerUnit);
  }

  toKg(quantity: Amount, unitCode: string, coffeeType: string): Decimal {
    return amount(quantity).times(this.kgPerUnit(unitCode, coffeeType));
  }

  fromKg(kg: Amount, unitCode: string, coffeeType: string): Decimal {
    return amount(kg).div(this.kgPerUnit(unitCode, coffeeType));
  }

  /** kg_exc = kg_perg × 70 / FR. */
  excelsoKg(pergaminoKg: Amount, fr: string): Decimal {
    return amount(pergaminoKg).times(70).div(factor(fr));
  }

  /**
   * kg_pas = table(FR) × kg_perg / 125. A non-integer FR looks up the nearest row (half up), returned
   * as `rowFr` so it can be recorded. Without a row the pasilla is 0 and `inTable` is false (warn).
   */
  pasillaKg(pergaminoKg: Amount, fr: string, rows: readonly YieldRow[]): { kg: Decimal; rowFr: number; inTable: boolean } {
    const rowFr = factor(fr).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber();
    const row = rows.find((r) => r.fr === rowFr);
    const kg = amount(pergaminoKg).times(row?.kgPasilla ?? 0).div(125);
    return { kg, rowFr, inTable: Boolean(row) };
  }
}
