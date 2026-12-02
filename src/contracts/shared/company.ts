import { z } from "zod";

/** Branded so a plain string can never be passed where a repository expects the company. */
export const companyIdSchema = z.uuid().brand<"CompanyId">();
export type CompanyId = z.infer<typeof companyIdSchema>;
