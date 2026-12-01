import type { HealthSource } from "@/contracts/health";

/** Band of one coffee type and factor, COP per carga. */
export interface BandRange {
  low: number;
  high: number;
}
export interface BandFact {
  coffee: string;
  fr: number;
  today: BandRange | null;
  previous: BandRange | null;
}
export interface BriefingFacts {
  bands: BandFact[];
  /** Sources whose check is not "ok". */
  lacking: HealthSource[];
}
/** Every figure of the text, as the number the text shows. */
export interface BriefingEvidence {
  bands: { coffee: string; fr: number; lowToday: number | null; highToday: number | null; lowPrevious: number | null; highPrevious: number | null }[];
  change: { lowCop: number; pct: number } | null;
  lacking: HealthSource[];
}

const LACKING_LABELS: Record<HealthSource, string> = {
  fnc: "el precio de la FNC",
  trm: "la TRM",
  news: "las noticias",
  band: "la banda de precio",
};
const cop = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0, useGrouping: true });
const pctFormat = new Intl.NumberFormat("es-CO", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const money = (value: number) => `$${cop.format(value)}`;

/**
 * The 5 lines at most. No model: every number comes from the facts, and the evidence repeats each one
 * so the grounding check can verify the text against it.
 */
export function buildBriefing({ bands, lacking }: BriefingFacts): { text: string; evidence: BriefingEvidence } {
  const lines: string[] = [];
  const shown = bands.slice(0, 2);
  for (const band of shown) {
    lines.push(
      band.today
        ? `Precio máximo de hoy (${band.coffee}, FR ${band.fr}): entre ${money(band.today.low)} y ${money(band.today.high)} por carga.`
        : `Hoy todavía no hay banda publicada para ${band.coffee}, FR ${band.fr}.`,
    );
  }
  if (shown.length === 0) lines.push("Todavía no hay tipos de café con banda de precio.");

  const compared = shown.find((band) => band.today && band.previous);
  let change: BriefingEvidence["change"] = null;
  if (compared?.today && compared.previous) {
    const delta = compared.today.low - compared.previous.low;
    const pct = Math.round((Math.abs(delta) / compared.previous.low) * 1000) / 10;
    if (delta === 0) {
      lines.push(`Frente al día hábil anterior, el límite bajo de ${compared.coffee} no cambió.`);
    } else {
      change = { lowCop: Math.abs(delta), pct };
      lines.push(`Frente al día hábil anterior, el límite bajo de ${compared.coffee} ${delta > 0 ? "subió" : "bajó"} ${money(Math.abs(delta))} (${pctFormat.format(pct)} %).`);
    }
  } else {
    lines.push("No hay banda del día hábil anterior para comparar.");
  }

  lines.push(lacking.length === 0 ? "No falta ningún dato." : `Falta: ${lacking.map((source) => LACKING_LABELS[source]).join(", ")}.`);

  return {
    text: lines.join("\n"),
    evidence: {
      bands: shown.map((band) => ({
        coffee: band.coffee,
        fr: band.fr,
        lowToday: band.today?.low ?? null,
        highToday: band.today?.high ?? null,
        lowPrevious: band.previous?.low ?? null,
        highPrevious: band.previous?.high ?? null,
      })),
      change,
      lacking,
    },
  };
}
