import "@/lib/zod-config";
import { z } from "zod";
import { NEWS_GROUP_IDS, NEWS_SETTINGS, type NewsSettings } from "../news/settings";
import { COFFEE_TYPES_MAX, PARTIES_MAX, activitySchema, brandSchema, citySchema, codeSchema, goalTextSchema, nameSchema, prioritiesSchema, termList } from "./fields";
import { nitDigitsSchema } from "./nit";

export const goalsSchema = z.strictObject({
  /** Where the company stands today, in the user's words. */
  currentSituation: goalTextSchema,
  /** What it wants to achieve. */
  target: goalTextSchema,
  /** Priorities in order of importance. */
  priorities: prioritiesSchema,
});
export type CompanyGoals = z.infer<typeof goalsSchema>;

export const newsTermsSchema = z.strictObject({ coffee: termList(), market: termList() });
export type NewsTerms = z.infer<typeof newsTermsSchema>;

/** What a coffee trading company tells about itself in the onboarding (stored in `company.profile`). */
export const companyProfileSchema = z.strictObject({
  city: citySchema,
  /** What the company does, in a sentence or two. */
  activity: activitySchema,
  /** Catalog codes of the coffee it trades. */
  coffeeTypes: z.array(codeSchema).max(COFFEE_TYPES_MAX),
  /** Catalog code of the unit it trades in; empty when not given. */
  unit: z.union([codeSchema, z.literal("")]),
  /** Who it buys from (producers, zone). */
  suppliers: termList(PARTIES_MAX),
  /** Who it sells to (trading partners). */
  buyers: termList(PARTIES_MAX),
  newsTerms: newsTermsSchema,
  goals: goalsSchema,
});
export type CompanyProfile = z.infer<typeof companyProfileSchema>;

/** The body of a company creation: the server validates it, it never trusts the browser. */
export const createCompanyInput = z.strictObject({
  name: nameSchema,
  /** The name shown in the header; empty means the company name. */
  brand: brandSchema,
  nit: nitDigitsSchema.optional(),
  profile: companyProfileSchema,
});
export type CreateCompanyInput = z.infer<typeof createCompanyInput>;

export const defaultNewsTerms = (): NewsTerms =>
  Object.fromEntries(NEWS_GROUP_IDS.map((id) => [id, [...NEWS_SETTINGS.newsGroups[id].terms]])) as NewsTerms;

export const emptyProfile = (): CompanyProfile => ({
  city: "",
  activity: "",
  coffeeTypes: [],
  unit: "",
  suppliers: [],
  buyers: [],
  newsTerms: defaultNewsTerms(),
  goals: { currentSituation: "", target: "", priorities: [] },
});

/** The news settings of a company: its own search terms over the shared context and exclusion words. */
export const newsSettingsOf = (terms: NewsTerms): NewsSettings => ({
  ...NEWS_SETTINGS,
  newsGroups: Object.fromEntries(
    NEWS_GROUP_IDS.map((id) => [id, { ...NEWS_SETTINGS.newsGroups[id], terms: terms[id] }]),
  ) as unknown as NewsSettings["newsGroups"],
});
