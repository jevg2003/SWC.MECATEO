import { costStructureSchema, type CostConcept, type CostStructure } from "@/core/pricing/cost-structure";

// Field rules shared by the company cost form and the own costs of a contract.

const UNIT_LABELS = { USC_LB_EXC: "USc/lb de excelso", COP_CARGA: "pesos por carga", COP_KG_PERG: "pesos por kg de pergamino" };

const isPercent = ({ concept, cost }: CostConcept) => (cost ? cost.mode === "PCT" : concept === "COMMISSION");

export const unitOf = (item: CostConcept) => {
  if (isPercent(item)) return "% del ingreso bruto";
  return item.cost?.mode === "FIXED" ? UNIT_LABELS[item.cost.unit] : UNIT_LABELS.USC_LB_EXC;
};

export const rulesOf = (item: CostConcept) => {
  if (isPercent(item)) return { decimals: 2 };
  return item.cost?.mode === "FIXED" && item.cost.unit !== "USC_LB_EXC" ? { integer: true } : { decimals: 4 };
};

/** A blank value is pending: no band is published until commission and margin are set. */
const withValue = (item: CostConcept, value: string) => {
  if (!value) return { ...item, cost: null };
  if (item.cost) return { ...item, cost: { ...item.cost, value } };
  return { ...item, cost: item.concept === "COMMISSION" ? { mode: "PCT", value } : { mode: "FIXED", value, unit: "USC_LB_EXC" } };
};

/** A blank certification means none, not a pending cost that would stop the band. */
const isOmitted = (item: CostConcept, value: string | undefined) => item.concept === "CERTIFICATION" && !value;

/** The concepts a form shows: certification is offered even when the stored structure does not list it. */
export const formConcepts = ({ concepts }: CostStructure): CostConcept[] =>
  concepts.some((c) => c.concept === "CERTIFICATION") ? concepts : [...concepts, { concept: "CERTIFICATION", appliesTo: ["INTERNATIONAL", "NATIONAL"], cost: null }];

/** The schema validates the result: this only gives the fields its shape. */
export const toStructure = (concepts: CostConcept[], values: string[], margin: string) =>
  ({
    concepts: concepts.flatMap((item, index) => (isOmitted(item, values[index]) ? [] : [withValue(item, values[index] ?? "")])),
    marginPct: margin || null,
  }) satisfies Record<keyof CostStructure, unknown>;

/** Issues of the structure by form field: positions are those of the form, not of the saved list. */
export function costIssues(concepts: CostConcept[], values: string[], margin: string, names: { value: (index: number) => string; margin: string }) {
  const issues = costStructureSchema.safeParse(toStructure(concepts, values, margin)).error?.issues ?? [];
  const shown = concepts.flatMap((item, index) => (isOmitted(item, values[index]) ? [] : [index]));
  return issues.map((i) => [i.path[0] === "marginPct" ? names.margin : names.value(shown[Number(i.path[1])] ?? 0), { message: i.message }] as const);
}
