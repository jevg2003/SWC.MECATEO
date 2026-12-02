import { COFFEE_CHOICES, UNIT_CHOICES } from "./fallback";
import type { OnboardingSeed, ProfilePatch } from "./schemas";

export type PreviewRowId = "activity" | "coffee" | "parties" | "news" | "goals";

/** One row of the live summary. A null text is still unknown and renders as a skeleton bar. */
export interface PreviewRow {
  id: PreviewRowId;
  title: string | null;
  lines: [string | null, string | null];
  tags: string[];
  /** Whether anything about this row is known yet. */
  known: boolean;
}

export interface Preview {
  name: string | null;
  city: string | null;
  rows: PreviewRow[];
}

const LISTED_TAGS = 3;
const LISTED_LINE_ITEMS = 3;

const clean = (value: string | undefined): string | null => value?.trim() || null;
const cleanAll = (values: readonly string[] | undefined): string[] => (values ?? []).map((value) => value.trim()).filter((value) => value !== "");
const joined = (values: string[]): string | null => (values.length > 0 ? values.join(", ") : null);
const labelOf = (choices: Readonly<Record<string, string>>, code: string) => Object.keys(choices).find((label) => choices[label] === code) ?? code;

function row(id: PreviewRowId, title: string | null, lines: [string | null, string | null], tags: string[]): PreviewRow {
  return { id, title, lines, tags, known: title !== null || lines.some((line) => line !== null) || tags.length > 0 };
}

/** What the live summary shows for the seed and the proposal gathered so far, in the order of the rows. */
export function buildPreview(seed: OnboardingSeed | null, patch: ProfilePatch): Preview {
  const types = cleanAll(patch.coffeeTypes).map((code) => labelOf(COFFEE_CHOICES, code));
  const suppliers = cleanAll(patch.suppliers);
  const buyers = cleanAll(patch.buyers);
  const terms = [...cleanAll(patch.newsTerms?.coffee), ...cleanAll(patch.newsTerms?.market)];
  const goalTexts = [clean(patch.goals?.target), clean(patch.goals?.currentSituation)].filter((text): text is string => text !== null);

  return {
    name: clean(seed?.name),
    city: clean(seed?.city) ?? clean(patch.city),
    rows: [
      row("activity", clean(patch.activity), [null, null], []),
      row("coffee", types[0] ?? null, [joined(types.slice(1)), patch.unit ? labelOf(UNIT_CHOICES, patch.unit) : null], types.slice(0, LISTED_TAGS)),
      row("parties", suppliers[0] ?? buyers[0] ?? null, [joined(suppliers.slice(1)), joined(buyers)], suppliers.slice(0, LISTED_TAGS)),
      row("news", terms[0] ?? null, [joined(terms.slice(1, 1 + LISTED_LINE_ITEMS)), null], terms.slice(0, LISTED_TAGS)),
      row("goals", goalTexts[0] ?? null, [goalTexts[1] ?? null, null], cleanAll(patch.goals?.priorities).slice(0, LISTED_TAGS)),
    ],
  };
}
