import { describe, expect, it } from "vitest";
import { TERMS_PER_GROUP_MAX, TERM_MAX } from "@/core/news/settings";
import { fieldMeta } from "@/lib/schema-meta";
import { termsSchema, thresholdsSchema, wordsSchema, type ThresholdValues } from "./validate";

const values = (overrides: Partial<ThresholdValues> = {}): ThresholdValues => ({
  trmDailyMovePct: 1,
  trmDailyAlertPct: 2,
  ...overrides,
});

const issueMap = (result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  Object.fromEntries((result.error?.issues ?? []).map((issue) => [String(issue.path[0]), issue.message]));

describe("thresholdsSchema (the schema the form validates with)", () => {
  it("accepts valid numbers", () => {
    expect(thresholdsSchema.safeParse(values()).success).toBe(true);
  });

  it("gives one neutral Spanish message per field, all at once", () => {
    const result = thresholdsSchema.safeParse(
      values({ trmDailyMovePct: undefined, trmDailyAlertPct: -1 }),
    );
    expect(issueMap(result)).toEqual({
      trmDailyMovePct: "Escriba un número.",
      trmDailyAlertPct: "El valor debe ser mayor que cero.",
    });
    expect(issueMap(thresholdsSchema.safeParse(values({ trmDailyAlertPct: 60 })))).toEqual({ trmDailyAlertPct: "El valor no puede pasar de 50." });
  });

  it("keeps the order rules between watch and alert", () => {
    expect(issueMap(thresholdsSchema.safeParse(values({ trmDailyMovePct: 3, trmDailyAlertPct: 2 })))).toEqual({
      trmDailyAlertPct: "El umbral de alerta debe ser igual o mayor que el de vigilar.",
    });
  });

  it("exposes the range of each threshold to its field", () => {
    expect(fieldMeta(thresholdsSchema, "trmDailyMovePct")).toMatchObject({ required: true, min: 0, max: 50 });
    expect(fieldMeta(thresholdsSchema, "trmDailyMovePct").integer).toBeUndefined();
  });
});

describe("termsSchema and wordsSchema", () => {
  const schema = termsSchema(["coffee", "market"]);

  it("accepts lists of terms", () => {
    expect(schema.safeParse({ coffee: ["a", "b"], market: [] }).success).toBe(true);
  });

  it("names the group whose term is too long, with the settings limit", () => {
    expect(issueMap(schema.safeParse({ coffee: ["ok"], market: ["a".repeat(TERM_MAX + 1)] }))).toEqual({ market: "Use 120 caracteres como máximo." });
  });

  it("limits the number of terms per group", () => {
    const many = Array.from({ length: TERMS_PER_GROUP_MAX + 1 }, (_, i) => `p${i}`);
    expect(issueMap(schema.safeParse({ coffee: many, market: [] }))).toEqual({ coffee: "Use 40 términos como máximo." });
  });

  it("shares the limits with the news settings and the fields", () => {
    expect(fieldMeta(schema, "market")).toMatchObject({ maxItems: TERMS_PER_GROUP_MAX, itemMaxLength: TERM_MAX, required: false });
    expect(fieldMeta(wordsSchema(["coffeeContext"]), "coffeeContext")).toMatchObject({ maxItems: TERMS_PER_GROUP_MAX, itemMaxLength: TERM_MAX });
  });
});
