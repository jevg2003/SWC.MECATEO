import { z } from "zod";
import { COST_CONCEPTS, costStructureSchema } from "@/core/pricing/cost-structure";
import { MISSING_INPUTS } from "@/core/pricing/pmp";
import { saleContractSchema } from "@/core/pricing/sale-contract";

// Administrator only: contracts, costs, margin and the exact price.

const text = z.string();

export const priceResultSchema = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("MISSING_INPUT"), missing: z.array(z.enum(MISSING_INPUTS)) }),
  z.strictObject({
    status: z.enum(["OK", "NOT_VIABLE", "INCOMPLETE_STRUCTURE"]),
    pmp: text,
    pmpExact: text,
    pmpCopKg: text,
    salePrice: text,
    pasillaIncome: text,
    grossIncome: text,
    fixedCosts: text,
    pctCosts: text,
    margin: text,
    concepts: z.array(z.strictObject({ concept: z.enum(COST_CONCEPTS), amount: text.nullable() })),
    yieldRowMissing: z.boolean(),
  }),
]);

export const adminEmptyInput = z.strictObject({});

const versionedContract = z.strictObject({
  contractId: z.uuid(),
  version: z.number().int(),
  validFrom: z.iso.datetime(),
  editedBy: text.nullable(),
  value: saleContractSchema,
});
export const contractsOutput = z.strictObject({
  contracts: z.array(versionedContract),
  /** Version 0: the defaults of DEC-04, nothing saved yet. */
  costs: z.strictObject({ version: z.number().int(), value: costStructureSchema }),
});
export type Contracts = z.infer<typeof contractsOutput>;

export const saveContractInput = z.strictObject({ contractId: z.uuid().optional(), contract: saleContractSchema });
export const saveContractOutput = z.strictObject({ contractId: z.uuid(), version: z.number().int() });

export const previewContractInput = z.strictObject({ contract: saleContractSchema });
export const previewContractOutput = z.strictObject({
  valueDate: z.iso.date(),
  rows: z.array(z.strictObject({ fr: z.number().int(), result: priceResultSchema })),
});
export type ContractPreview = z.infer<typeof previewContractOutput>;

export const saveCostsInput = z.strictObject({ costs: costStructureSchema });
export const saveCostsOutput = z.strictObject({ version: z.number().int() });

export const pricingDetailOutput = z.strictObject({
  /** Day of the latest calculation; null before the first one. */
  valueDate: z.iso.date().nullable(),
  /** No real contract has validated the formula yet (DEC-02). */
  formulaValidated: z.literal(false),
  rows: z.array(
    z.strictObject({
      contractId: z.uuid(),
      contractName: text,
      contractVersion: z.number().int(),
      costVersion: z.number().int(),
      /** The contract carries its own cost structure: `costVersion` was not used. */
      ownCosts: z.boolean(),
      coffeeType: text,
      fr: z.number().int(),
      /** The contract the User band of this type and FR comes from. */
      isBandReference: z.boolean(),
      quoteVersions: z.record(text, z.number().int()),
      computedAt: z.iso.datetime(),
      result: priceResultSchema,
    }),
  ),
});
export type PricingDetail = z.infer<typeof pricingDetailOutput>;
