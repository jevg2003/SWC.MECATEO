/** A number written in an answer, as the person reads it and as a value. */
export interface Figure {
  raw: string;
  value: number;
  decimals: number;
  /** "millones" or "mil" after the number: the value is already scaled, so it only matches approximately. */
  scaled: boolean;
}

export interface GroundingResult {
  /** Figures that need a source: money, percentages, decimals and any number of 100 or more. */
  checked: number;
  /** The ones no tool result, attachment or question of the person contains. */
  ungrounded: string[];
}

// Optional $ or sign, digits with thousands points and decimal comma (es-CO), or plain digits with a decimal point.
const NUMBER = /(?<![\w.,/-])[$]?\s?\d[\d.,]*\d(?:\s?(?:millones|millón|mil)\b)?(?:\s?%)?|(?<![\w.,/-])[$]?\s?\d(?:\s?(?:millones|millón|mil)\b)?(?:\s?%)?/gi;
const DATE = /\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/g;
const LINK = /\[[^\]]*\]\([^)]*\)|https?:\/\/\S+/g;

/** "2.150.000" -> 2150000, "3.912,40" -> 3912.4, "312,50" -> 312.5, "3163.76" -> 3163.76. Null when it is not a number. */
export function parseNumber(token: string): { value: number; decimals: number } | null {
  const clean = token.replace(/[^\d.,]/g, "");
  if (!clean) return null;
  let normalized: string;
  if (clean.includes(",")) normalized = clean.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(clean)) normalized = clean.replace(/\./g, "");
  else normalized = clean;
  const value = Number(normalized);
  if (!Number.isFinite(value)) return null;
  return { value, decimals: normalized.includes(".") ? normalized.split(".")[1].length : 0 };
}

/** Numbers of an answer that deserve a source. Years, dates, list numbers and small counts ("7 días") are not figures. */
export function figuresOf(text: string): Figure[] {
  const stripped = text.replace(LINK, " ").replace(DATE, " ");
  const found: Figure[] = [];
  for (const match of stripped.matchAll(NUMBER)) {
    const raw = match[0].trim();
    const parsed = parseNumber(raw);
    if (!parsed) continue;
    const scaled = /millon|millón|mil\b/i.test(raw);
    const marked = /[$%]/.test(raw) || scaled;
    const isYear = parsed.decimals === 0 && parsed.value >= 1900 && parsed.value <= 2100 && !/[.,]/.test(raw) && !marked;
    if (isYear) continue;
    if (!marked && parsed.decimals === 0 && parsed.value < 100) continue;
    found.push({ raw, ...parsed, scaled });
  }
  return found;
}

/** Every number of a piece of evidence: tool results (JSON), questions and attached text. */
export function evidenceNumbers(evidence: readonly string[]): number[] {
  const numbers: number[] = [];
  for (const piece of evidence) {
    for (const match of piece.replace(LINK, " ").matchAll(/-?\d[\d.,]*\d|\d/g)) {
      const parsed = parseNumber(match[0]);
      if (parsed) numbers.push(parsed.value);
      // JSON writes decimals with a point: "0.125" is a decimal there, not 125, so keep both readings.
      if (/^\d{1,3}\.\d{3}$/.test(match[0])) numbers.push(Number(match[0]));
    }
  }
  return numbers;
}

const SCALE = (raw: string) => (/millon|millón/i.test(raw) ? 1e6 : /mil\b/i.test(raw) ? 1e3 : 1);
const round = (value: number, decimals: number) => Math.round(value * 10 ** decimals) / 10 ** decimals;

/** True when the figure is one of the evidence numbers, rounded to the decimals the answer shows. */
export function isGrounded(figure: Figure, numbers: readonly number[]): boolean {
  if (figure.scaled) {
    const target = figure.value * SCALE(figure.raw);
    return numbers.some((value) => Math.abs(value - target) <= Math.abs(target) * 0.006);
  }
  return numbers.some((value) => Math.abs(round(value, figure.decimals) - figure.value) < 1e-9);
}

/** Checks the figures an answer states against what the assistant was given: tool results, the questions and attachments. */
export function checkGrounding(answer: string, evidence: readonly string[]): GroundingResult {
  const figures = figuresOf(answer);
  const numbers = evidenceNumbers(evidence);
  const ungrounded = [...new Set(figures.filter((figure) => !isGrounded(figure, numbers)).map((figure) => figure.raw))];
  return { checked: figures.length, ungrounded };
}
