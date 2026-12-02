import { describe, expect, it } from "vitest";
import { legacyCompanies } from "./legacy";

describe("legacyCompanies", () => {
  it("keeps name, NIT, city, activity and goals, and drops the generic fields", () => {
    const raw = JSON.stringify({
      state: {
        companies: [
          { id: "x", name: "Acme", nit: "860025900", city: "Cali", activity: "Café", regulationKeywords: ["arancel"], goals: { target: "Exportar", currentSituation: "", priorities: [] } },
          { name: "" },
        ],
      },
    });
    const [only, ...rest] = legacyCompanies(raw);
    expect(rest).toEqual([]);
    expect(only).toMatchObject({ name: "Acme", nit: "860025900", profile: { city: "Cali", activity: "Café", goals: { target: "Exportar" } } });
    expect(JSON.stringify(only)).not.toContain("arancel");
  });

  it.each([null, "not json", "{}"])("gives nothing for %s", (raw) => {
    expect(legacyCompanies(raw)).toEqual([]);
  });
});
