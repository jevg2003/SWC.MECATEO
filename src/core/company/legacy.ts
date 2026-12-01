import { createCompanyInput, emptyProfile, type CreateCompanyInput } from "./profile";

/** Where the generic SWC kept its companies, in the browser. Read only: nothing is deleted. */
export const LEGACY_COMPANIES_KEY = "swc:companies:v1";
/** Set once they were brought to the server, so the offer is not repeated. */
export const LEGACY_IMPORTED_KEY = "swc:companies:imported";

const record = (value: unknown): Record<string, unknown> => (typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {});
const text = (value: unknown) => (typeof value === "string" ? value : "");

/** The saved browser companies that fit the coffee profile; the fields the product dropped are left behind. */
export function legacyCompanies(raw: string | null): CreateCompanyInput[] {
  let saved: unknown;
  try {
    saved = JSON.parse(raw ?? "null");
  } catch {
    return [];
  }
  const companies = record(record(saved).state).companies;
  if (!Array.isArray(companies)) return [];
  return companies.slice(0, 20).flatMap((item) => {
    const old = record(item);
    const goals = record(old.goals);
    const parsed = createCompanyInput.safeParse({
      name: old.name,
      brand: "",
      nit: text(old.nit) || undefined,
      profile: {
        ...emptyProfile(),
        city: text(old.city),
        activity: text(old.activity),
        goals: { currentSituation: text(goals.currentSituation), target: text(goals.target), priorities: Array.isArray(goals.priorities) ? goals.priorities : [] },
      },
    });
    return parsed.success ? [parsed.data] : [];
  });
}
