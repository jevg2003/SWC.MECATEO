import type { AlertEvidence, AlertView } from "@/contracts/alerts";

const day = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const date = (key: string) => day.format(new Date(`${key}T00:00:00Z`));
const cop = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });

type Texts = Pick<AlertView, "statement" | "backtestText" | "costNote">;

/** R-20: always "N de cada M" past cases with their period, never a certainty. */
export function alertTexts(outcome: AlertView["outcome"], horizonDays: number, evidence: AlertEvidence): Texts {
  const { similar, base, backtest, holdingCost, historyDays } = evidence;
  const rose = holdingCost > 0 ? "subió más que el costo de guardar" : "subió";
  const sentence = (cases: NonNullable<AlertEvidence["similar"]>, n: number, what: string, label: string) =>
    `Históricamente, en ${n} de cada ${cases.m} ${label} (del ${date(cases.from)} al ${date(cases.to)}) el precio ${what} a ${horizonDays} días.`;

  let statement: string | null = null;
  if (outcome === "KEEP" && similar) statement = sentence(similar, similar.n, rose, "casos parecidos");
  else if (outcome !== "NO_SIGNAL" && similar) statement = sentence(similar, similar.m - similar.n, `no ${rose}`, "casos parecidos");
  // Without a signal the frequency is context only, never a recommendation (DEC-01.6).
  else if (base) statement = `Contexto, no es una recomendación. ${sentence(base, base.n, rose, "casos")}`;

  const result = backtest.economicCopCarga;
  const backtestText =
    backtest.events < backtest.minEvents
      ? `Backtest: histórico insuficiente: ${historyDays} días.`
      : `Backtest ${date(backtest.from!)} a ${date(backtest.to!)} (${backtest.events} casos): siguiendo esta regla habría ${result < 0 ? "perdido" : "ganado"} ${cop.format(Math.abs(result))} COP/carga frente a vender siempre el mismo día.${backtest.passed ? "" : " La regla no está aprobada."}`;

  return { statement, backtestText, costNote: holdingCost === 0 ? "Sin costo de guardar configurado." : null };
}
