// Apart from cost-structure.ts on purpose: the client imports that one, and these values must not ship to the browser.
import { costStructureSchema, type CostConcept, type CostStructure, type SaleType } from "./cost-structure";

const both: SaleType[] = ["INTERNATIONAL", "NATIONAL"];
const intl: SaleType[] = ["INTERNATIONAL"];
const usc = (concept: CostConcept["concept"], value: string, appliesTo: SaleType[], onlyIfReference?: "FOB") => ({
  concept,
  appliesTo,
  onlyIfReference,
  cost: { mode: "FIXED" as const, value, unit: "USC_LB_EXC" as const },
});

/** Initial values of 11 DEC-04 (to be validated). Commission and margin stay empty: no band until the client sets them. */
export const DEFAULT_COST_STRUCTURE: CostStructure = costStructureSchema.parse({
  concepts: [
    usc("PLANT_TRANSPORT", "2", both),
    usc("MILLING", "3.15", intl),
    usc("BAGS", "1.75", intl),
    usc("SAMPLING", "2", intl),
    usc("PORT_TRANSPORT", "3", intl, "FOB"),
    usc("EXPORT_LOGISTICS", "1.6", intl, "FOB"),
    usc("FINANCING", "2.5", both),
    usc("LEVY", "6", intl),
    { concept: "COMMISSION", appliesTo: both, cost: null },
  ],
  marginPct: null,
});
