import { z } from "zod";
import { newsTermsSchema } from "@/core/company/profile";
import { roleSchema } from "@/core/access/role";
import { companyIdSchema } from "./shared/company";

export { createCompanyInput, type CreateCompanyInput } from "@/core/company/profile";

const option = z.strictObject({ code: z.string(), name: z.string() });

export const companySummarySchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  /** Brand name shown in the header. */
  displayName: z.string(),
  role: roleSchema,
  city: z.string(),
  activity: z.string(),
  newsTerms: newsTermsSchema,
  /** The company the migration created: it inherits what this browser saved before companies existed. */
  initial: z.boolean(),
});
export type CompanySummary = z.infer<typeof companySummarySchema>;

/** Only the person's own companies. The catalog options travel only to who may create one. */
export const myCompaniesOutput = z.strictObject({
  companies: z.array(companySummarySchema),
  activeCompanyId: z.string().nullable(),
  canCreate: z.boolean(),
  coffeeTypes: z.array(option),
  units: z.array(option),
});
export type MyCompanies = z.infer<typeof myCompaniesOutput>;

export const createCompanyOutput = z.strictObject({ companyId: z.string() });
export const activeCompanyInput = z.strictObject({ companyId: companyIdSchema });
