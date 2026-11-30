import { buildTermGroup, type TermGroupDefinition } from "@/core/text/term-groups";

/** Context and excluded words of the fixture groups. */
const CONTEXT_WORDS = ["Colombia", "colombiana", "Medellín", "Antioquia", "Itagüí"];
const EXCLUDE_WORDS = ["fútbol", "horóscopo", "goles"];

const DEFINITIONS: TermGroupDefinition[] = [
  // A name that also belongs to a foreign firm counts only with a Colombian context word.
  { id: "company", label: "Empresa y competidores", terms: ["Empresa Ejemplo", "Competidora Uno", "Competidora Dos", "Competidora Tres"], contextTerms: ["Empresa Ejemplo"] },
  { id: "sector", label: "Sector", terms: ["piezas metálicas", "industria metalmecánica"], contextTerms: "all" },
  { id: "regulation", label: "Regulación y sostenibilidad", terms: ["arancel acero", "economía circular"], contextTerms: "all" },
  { id: "operations", label: "Riesgos operativos", terms: ["precio del gas natural", "paro camionero", "tasa de cambio", "Itagüí"], contextTerms: "all" },
];

/** Four term groups for the news pipeline tests: the server accepts any bounded groups the browser sends. */
export const TEST_TERM_GROUPS = DEFINITIONS.map((definition) => buildTermGroup(definition, { requireAny: CONTEXT_WORDS, excludeAny: EXCLUDE_WORDS }));
