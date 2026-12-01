import "@/lib/zod-config";
import { z } from "zod";
import { COFFEE_TYPES_MAX, PARTIES_MAX, activitySchema, brandSchema, citySchema, goalTextSchema, nameSchema, prioritiesSchema, termList } from "@/core/company/fields";
import { optionalNitInputSchema, nitOf } from "@/core/company/nit";
import { defaultNewsTerms, type CreateCompanyInput } from "@/core/company/profile";
import type { OnboardingSeed, ProfilePatch } from "./schemas";

/** What the user reviews in the last step. Empty strings stand for "not given" so inputs stay controlled. */
export const confirmFormSchema = z.object({
  name: nameSchema,
  brand: brandSchema,
  nit: optionalNitInputSchema,
  city: citySchema,
  activity: activitySchema,
  coffeeTypes: z.array(z.string()).max(COFFEE_TYPES_MAX),
  unit: z.string(),
  suppliers: termList(PARTIES_MAX),
  buyers: termList(PARTIES_MAX),
  newsTerms: z.object({ coffee: termList(), market: termList() }),
  currentSituation: goalTextSchema,
  target: goalTextSchema,
  priorities: prioritiesSchema,
});
export type ConfirmValues = z.infer<typeof confirmFormSchema>;

/** The initial values of the confirm form: the seed, then what was proposed, then the defaults. */
export function buildConfirmValues(seed: OnboardingSeed, patch: ProfilePatch): ConfirmValues {
  const newsTerms = patch.newsTerms ?? defaultNewsTerms();
  return {
    name: seed.name,
    brand: "",
    nit: seed.nit ?? "",
    city: seed.city ?? patch.city ?? "",
    activity: patch.activity ?? "",
    coffeeTypes: [...(patch.coffeeTypes ?? [])],
    unit: patch.unit ?? "",
    suppliers: [...(patch.suppliers ?? [])],
    buyers: [...(patch.buyers ?? [])],
    newsTerms: { coffee: [...newsTerms.coffee], market: [...newsTerms.market] },
    currentSituation: patch.goals?.currentSituation ?? "",
    target: patch.goals?.target ?? "",
    priorities: [...(patch.goals?.priorities ?? [])],
  };
}

/** The request that creates the company from the reviewed values. */
export function buildCompanyInput(values: ConfirmValues): CreateCompanyInput {
  const nit = nitOf(values.nit);
  return {
    name: values.name.trim(),
    brand: values.brand.trim(),
    ...(nit ? { nit } : {}),
    profile: {
      city: values.city.trim(),
      activity: values.activity.trim(),
      coffeeTypes: values.coffeeTypes,
      unit: values.unit,
      suppliers: values.suppliers,
      buyers: values.buyers,
      newsTerms: values.newsTerms,
      goals: { currentSituation: values.currentSituation.trim(), target: values.target.trim(), priorities: values.priorities },
    },
  };
}
