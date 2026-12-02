import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { fullTour, INTRO_STEP, SHELL_STEPS, singleTour, TOURS, tourOfPath, type TourStep } from "./tours";

const everyStep = (): TourStep[] => [INTRO_STEP, ...SHELL_STEPS, ...TOURS.flatMap((tour) => tour.steps)];
const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

describe("tutorial copy", () => {
  it.each(everyStep().map((step) => [step.title, step] as const))("%s: no long dash, short title and description, no step numbering", (_title, step) => {
    for (const text of [step.title, step.text]) {
      expect(text, "a long dash").not.toMatch(/[—–]/);
      expect(text, "an emoji or a symbol").not.toMatch(/\p{Extended_Pictographic}/u);
    }
    expect(words(step.title), "title words").toBeLessThanOrEqual(6);
    expect(words(step.text), "description words").toBeLessThanOrEqual(25);
    expect(step.title).not.toMatch(/^(paso|etapa|fase)\s*\d/i);
    // The person is addressed as "usted": never the informal forms.
    expect(step.text).not.toMatch(/\b(tú|tu|puedes|tienes|quieres)\b/i);
  });

  it("avoids filler verbs", () => {
    for (const step of everyStep()) expect(`${step.title} ${step.text}`).not.toMatch(/\b(potencie|descubra|desbloquee|revolucione|sin fricciones)\b/i);
  });

  it("uses one label per screen in the menu", () => {
    const labels = TOURS.map((tour) => tour.label);
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels).not.toContain("Tour");
  });
});

/** Every `data-tour` value written in the screens, with the page prefixes that PageTabs completes. */
function declaredAnchors(): Set<string> {
  const found = new Set<string>();
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.tsx$/.test(name) && !/\.test\./.test(name)) {
        const source = readFileSync(full, "utf8");
        for (const match of source.matchAll(/data-tour="([a-z]+\.[a-z]+)"/g)) found.add(match[1]!);
        for (const match of source.matchAll(/\btour="([a-z]+)"/g)) {
          found.add(`${match[1]}.pestanas`);
          found.add(`${match[1]}.contenido`);
        }
      }
    }
  };
  walk(path.join(process.cwd(), "src"));
  return found;
}

describe("tutorial anchors", () => {
  it("every anchor a step points at exists in the screens, so a redesign cannot silently break a tutorial", () => {
    const declared = declaredAnchors();
    const missing = everyStep()
      .flatMap((step) => (step.anchor ? [step.anchor] : []))
      .filter((anchor) => !declared.has(anchor));
    expect(missing).toEqual([]);
  });

  it("steps of one screen do not repeat an anchor", () => {
    for (const tour of TOURS) {
      const anchors = tour.steps.flatMap((step) => (step.anchor ? [step.anchor] : []));
      expect(new Set(anchors).size, tour.id).toBe(anchors.length);
    }
  });
});

describe("tour composition", () => {
  it("the full tour starts with the welcome and the menu, then every screen in order", () => {
    const segments = fullTour(true);
    expect(segments[0]!.steps[0]).toBe(INTRO_STEP);
    expect(segments.map((segment) => segment.route)).toEqual(["/precio", "/precio", "/mercado", "/operaciones", "/competencia", "/entorno", null, "/configuracion"]);
  });

  it("a User never sees the administrator steps nor Configuración", () => {
    const segments = fullTour(false);
    expect(segments.some((segment) => segment.route === "/configuracion")).toBe(false);
    const precio = segments.find((segment) => segment.steps.some((step) => step.anchor === "precio.banda"));
    expect(precio!.steps.some((step) => step.anchor === "precio.pestanas")).toBe(false);
    expect(singleTour("precio", true)[0]!.steps.some((step) => step.anchor === "precio.pestanas")).toBe(true);
  });

  it("finds the tutorial of the screen a person is on", () => {
    expect(tourOfPath("/mercado")?.id).toBe("mercado");
    expect(tourOfPath("/empresas")).toBeUndefined();
  });
});
