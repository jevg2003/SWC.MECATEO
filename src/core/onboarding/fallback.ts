import { defaultNewsTerms } from "../company/profile";
import { MAX_QUESTIONS_PER_BLOCK, type AiBlock, type Answer, type OnboardingSeed, type ProfilePatch, type Question } from "./schemas";

/** Choices of the built-in questions, with the code of the seeded catalog (drizzle/0004) each one stands for. */
export const COFFEE_CHOICES: Readonly<Record<string, string>> = {
  "Pergamino seco": "pergamino_seco",
  "Excelso (verde exportable)": "excelso",
  Pasilla: "pasilla",
  "Café especial": "especial",
};
export const UNIT_CHOICES: Readonly<Record<string, string>> = {
  Kilogramo: "kg",
  "Arroba de 12,5 kg": "arroba_12_5",
  "Carga de 125 kg": "carga_125",
  Libra: "lb",
};

/** Worries the user can pick, with the news terms each one adds to the search. */
const WORRIES: Readonly<Record<string, { group: "coffee" | "market"; terms: readonly string[] }>> = {
  "Precio internacional": { group: "market", terms: ["contrato C café"] },
  "Tasa de cambio": { group: "market", terms: ["dólar Colombia"] },
  "Clima y cosecha": { group: "coffee", terms: ["clima caficultura"] },
  "Plagas y enfermedades": { group: "coffee", terms: ["roya del café"] },
  "Transporte y logística": { group: "coffee", terms: ["bloqueos vías"] },
};

const QUESTIONS: Readonly<Record<AiBlock, readonly Question[]>> = {
  empresa: [
    { id: "fb-empresa-cafe", block: "empresa", kind: "multi", prompt: "¿Qué tipos de café compra o vende?", why: "Define el catálogo con el que registrará sus operaciones.", options: Object.keys(COFFEE_CHOICES) },
    { id: "fb-empresa-unidad", block: "empresa", kind: "single", prompt: "¿En qué unidad negocia normalmente?", why: "Las cantidades y los precios se leen en esa unidad.", options: Object.keys(UNIT_CHOICES) },
    { id: "fb-empresa-compra", block: "empresa", kind: "text", prompt: "¿A quién le compra y en qué zona? Sepárelos con comas.", why: "Describe de dónde viene su café.", maxChars: 400 },
    { id: "fb-empresa-venta", block: "empresa", kind: "text", prompt: "¿A quién le vende? Sepárelos con comas.", why: "Sus aliados comerciales fijan cómo se calcula el precio.", maxChars: 400 },
  ],
  objetivos: [
    { id: "fb-objetivos-situacion", block: "objetivos", kind: "text", prompt: "¿Dónde está hoy la empresa?", why: "Describe el punto de partida de sus decisiones.", maxChars: 600 },
    { id: "fb-objetivos-meta", block: "objetivos", kind: "text", prompt: "¿Qué desea lograr en los próximos doce meses?", why: "Las metas ordenan qué señales importan.", maxChars: 600 },
    { id: "fb-objetivos-riesgos", block: "objetivos", kind: "multi", prompt: "¿Qué le preocupa más?", why: "Cada preocupación agrega términos de búsqueda de noticias.", options: Object.keys(WORRIES), allowOther: true },
    { id: "fb-objetivos-decisiones", block: "objetivos", kind: "text", prompt: "¿Qué decisiones debe tomar pronto?", why: "Ayuda a priorizar alertas y análisis.", maxChars: 600 },
  ],
};

/** Items of a free-text list separated by commas, semicolons or new lines; empty and repeated items are dropped. */
export function splitList(raw: string): string[] {
  const seen = new Set<string>();
  return raw
    .split(/[,;\n]/)
    .map((item) => item.trim())
    .filter((item) => {
      const key = item.toLowerCase();
      if (!item || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

/**
 * The next built-in question of a block, or null when the block is over: the cap counts the answers of that
 * block, whoever asked the question, so a model that already asked some of them still leaves the cap intact.
 */
export function fallbackQuestion(block: AiBlock, answers: readonly Answer[]): Question | null {
  const inBlock = answers.filter((answer) => answer.block === block);
  if (inBlock.length >= MAX_QUESTIONS_PER_BLOCK[block]) return null;
  const answered = new Set(inBlock.map((answer) => answer.questionId));
  return QUESTIONS[block].find((question) => !answered.has(question.id)) ?? null;
}

const answerOf = (answers: readonly Answer[], id: string): Answer | undefined => answers.find((answer) => answer.questionId === id && !answer.skipped);
const valueOf = (answer: Answer | undefined): string => [...(answer?.selected ?? []), answer?.text ?? ""].filter(Boolean).join(", ");
const codesOf = (answer: Answer | undefined, choices: Readonly<Record<string, string>>) => (answer?.selected ?? []).flatMap((name) => choices[name] ?? []);
const listOf = (answers: readonly Answer[], id: string) => splitList(valueOf(answerOf(answers, id))).slice(0, 20).map((item) => item.slice(0, 120));

/** What the answers of a block tell about the profile, without a model. `objetivos` yields the complete proposal. */
export function fallbackPatch(_seed: OnboardingSeed, block: AiBlock, answers: readonly Answer[]): ProfilePatch {
  const coffeeTypes = codesOf(answerOf(answers, "fb-empresa-cafe"), COFFEE_CHOICES);
  const [unit] = codesOf(answerOf(answers, "fb-empresa-unidad"), UNIT_CHOICES);
  const suppliers = listOf(answers, "fb-empresa-compra");
  const buyers = listOf(answers, "fb-empresa-venta");
  const patch: ProfilePatch = {
    ...(coffeeTypes.length > 0 ? { coffeeTypes } : {}),
    ...(unit ? { unit } : {}),
    ...(suppliers.length > 0 ? { suppliers } : {}),
    ...(buyers.length > 0 ? { buyers } : {}),
  };
  if (block === "empresa") return patch;

  const worries = (answerOf(answers, "fb-objetivos-riesgos")?.selected ?? []).flatMap((name) => WORRIES[name] ?? []);
  const newsTerms = defaultNewsTerms();
  for (const { group, terms } of worries) newsTerms[group] = [...new Set([...newsTerms[group], ...terms])];
  return {
    ...patch,
    newsTerms,
    goals: {
      currentSituation: answerOf(answers, "fb-objetivos-situacion")?.text ?? "",
      target: answerOf(answers, "fb-objetivos-meta")?.text ?? "",
      priorities: splitList(valueOf(answerOf(answers, "fb-objetivos-decisiones"))).slice(0, 10).map((item) => item.slice(0, 200)),
    },
  };
}
