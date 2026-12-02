import { describe, expect, it } from "vitest";
import { checkGrounding } from "@/features/asistente/grounding";
import { buildBriefing, type BriefingFacts } from "./build";

const facts: BriefingFacts = {
  bands: [
    { coffee: "Pergamino seco", fr: 94, today: { low: 1_900_000, high: 1_950_000 }, previous: { low: 1_880_000, high: 1_930_000 } },
    { coffee: "Pasilla", fr: 94, today: { low: 1_200_000, high: 1_250_000 }, previous: null },
  ],
  lacking: ["fnc", "trm"],
};

/** The same check the job runs before it saves. */
const grounded = (text: string, evidence: unknown) => checkGrounding(text, [JSON.stringify(evidence)]);

describe("daily briefing", () => {
  it("is at most 5 lines and says the price band, the change and what is missing", () => {
    const { text } = buildBriefing(facts);
    expect(text.split("\n").length).toBeLessThanOrEqual(5);
    expect(text).toContain("Precio máximo de hoy (Pergamino seco, FR 94): entre $1.900.000 y $1.950.000 por carga.");
    expect(text).toContain("el límite bajo de Pergamino seco subió $20.000 (1,1 %)");
    expect(text).toContain("Falta: el precio de la FNC, la TRM.");
  });

  it("every figure of the text is in the evidence (checked with the assistant's grounding)", () => {
    const { text, evidence } = buildBriefing(facts);
    const result = grounded(text, evidence);
    expect(result.checked).toBeGreaterThanOrEqual(6);
    expect(result.ungrounded).toEqual([]);
  });

  it("a figure that is not in the evidence is detected", () => {
    const { text, evidence } = buildBriefing(facts);
    expect(grounded(text.replace("$20.000", "$25.000"), evidence).ungrounded).toEqual(["$25.000"]);
  });

  it("a drop says it fell, no change says so, and no previous band says there is nothing to compare", () => {
    const dropped = buildBriefing({ ...facts, bands: [{ ...facts.bands[0]!, previous: { low: 1_950_000, high: 2_000_000 } }] });
    expect(dropped.text).toContain("bajó $50.000 (2,6 %)");
    expect(grounded(dropped.text, dropped.evidence).ungrounded).toEqual([]);
    const same = buildBriefing({ ...facts, bands: [{ ...facts.bands[0]!, previous: facts.bands[0]!.today }] });
    expect(same.text).toContain("no cambió");
    expect(same.evidence.change).toBeNull();
    expect(buildBriefing({ ...facts, bands: [facts.bands[1]!] }).text).toContain("No hay banda del día hábil anterior para comparar.");
  });

  it("with no band today it says so, and with nothing missing it says that", () => {
    const { text, evidence } = buildBriefing({ bands: [{ coffee: "Pergamino seco", fr: 94, today: null, previous: null }], lacking: [] });
    expect(text).toContain("Hoy todavía no hay banda publicada para Pergamino seco, FR 94.");
    expect(text).toContain("No falta ningún dato.");
    expect(grounded(text, evidence).ungrounded).toEqual([]);
    expect(buildBriefing({ bands: [], lacking: [] }).text).toContain("Todavía no hay tipos de café");
  });

  it("shows at most two coffee types, so the text stays within 5 lines", () => {
    const many = Array.from({ length: 5 }, (_, i) => ({ ...facts.bands[0]!, coffee: `Tipo ${i}` }));
    expect(buildBriefing({ ...facts, bands: many }).text.split("\n").length).toBeLessThanOrEqual(5);
  });
});
