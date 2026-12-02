import { getToolName, isToolUIPart, type UIMessage } from "ai";
import { DatabaseIcon } from "lucide-react";
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace";
import { safeHttpUrl } from "@/lib/safe-url";

type Part = UIMessage["parts"][number];
export type ToolPart = Extract<Part, { type: `tool-${string}` | "dynamic-tool" }>;

export const isToolPart = (part: Part): part is ToolPart => isToolUIPart(part);

const LABELS: Record<string, { running: string; done: string }> = {
  get_market_snapshot: { running: "Consultando los precios del café", done: "Consulté los precios del café" },
  get_trm: { running: "Consultando la TRM", done: "Consulté la TRM" },
  get_price_history: { running: "Consultando el historial", done: "Consulté el historial" },
  get_seasonality: { running: "Consultando la estacionalidad", done: "Consulté la estacionalidad" },
  get_alerts: { running: "Consultando las alertas", done: "Consulté las alertas" },
  get_operations_summary: { running: "Consultando las operaciones", done: "Consulté las operaciones" },
  get_price_band: { running: "Consultando la banda de precio", done: "Consulté la banda de precio" },
  get_competition: { running: "Consultando la competencia", done: "Consulté la competencia" },
  get_news: { running: "Consultando las noticias", done: "Consulté las noticias" },
  search_documents: { running: "Buscando en los documentos", done: "Consulté los documentos" },
  get_pmp_breakdown: { running: "Consultando el precio máximo", done: "Consulté el precio máximo" },
  get_costs_and_contracts: { running: "Consultando costos y contratos", done: "Consulté costos y contratos" },
  propose_operation: { running: "Preparando la operación", done: "Preparé una operación para su confirmación" },
  propose_competitor_price: { running: "Preparando el precio de la competencia", done: "Preparé un precio de la competencia para su confirmación" },
  propose_contract: { running: "Preparando el contrato", done: "Preparé un contrato para su confirmación" },
  propose_costs: { running: "Preparando los costos", done: "Preparé los costos para su confirmación" },
  web_search: { running: "Buscando en internet", done: "Busqué en internet" },
};

interface Source {
  name: string;
  url?: string;
  fetchedAt?: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

function sourcesOf(output: unknown): Source[] {
  if (!isRecord(output)) return [];
  // Web search (provider tool): its sources are plain page links.
  if (Array.isArray(output.sources)) {
    return output.sources.flatMap((item): Source[] => {
      const url = isRecord(item) && typeof item.url === "string" ? safeHttpUrl(item.url) : undefined;
      return url ? [{ name: new URL(url).hostname, url }] : [];
    });
  }
  const found: unknown[] = [];
  const collect = (value: unknown) => {
    if (Array.isArray(value)) value.forEach(collect);
    else if (isRecord(value) && typeof value.sourceId === "string") found.push(value);
  };
  collect(output.provenance);
  const unique = new Map<string, Source>();
  for (const item of found) {
    if (!isRecord(item)) continue;
    const url = typeof item.url === "string" ? safeHttpUrl(item.url) : undefined;
    const name = typeof item.attribution === "string" ? item.attribution : String(item.sourceId);
    unique.set(`${name}|${url}`, { name, url, fetchedAt: typeof item.fetchedAt === "string" ? item.fetchedAt : undefined });
  }
  return [...unique.values()];
}

function problemOf(part: ToolPart): string | undefined {
  if (part.state === "output-error") return "No pude consultar esta fuente.";
  if (part.state === "output-available" && isRecord(part.output) && "status" in part.output && part.output.status !== "ok") {
    return part.output.status === "empty" ? "La fuente no devolvió datos." : "No pude consultar esta fuente.";
  }
  return undefined;
}

function ToolLine({ part }: { part: ToolPart }) {
  const name = getToolName(part);
  const label = LABELS[name] ?? { running: "Consultando datos", done: "Consulté datos" };
  const running = part.state === "input-streaming" || part.state === "input-available";
  const problem = problemOf(part);
  const sources = part.state === "output-available" ? sourcesOf(part.output) : [];

  const line = (
    <TraceLine status={running ? "running" : problem ? "error" : undefined}>
      <TraceIcon>
        <DatabaseIcon />
      </TraceIcon>
      <TraceTitle>{running ? `${label.running}…` : label.done}</TraceTitle>
      {problem && <TraceDescription>{problem}</TraceDescription>}
    </TraceLine>
  );

  if (sources.length === 0) return line;
  return (
    <TraceCollapsible>
      <TraceCollapsibleTrigger>{line}</TraceCollapsibleTrigger>
      <TraceCollapsibleContent>
        <Trace>
          {sources.map((source) => {
            const content = (
              <TraceLine>
                <TraceTitle>{source.name}</TraceTitle>
                {source.fetchedAt && <TraceDescription>{source.fetchedAt.slice(0, 10)}</TraceDescription>}
              </TraceLine>
            );
            return source.url ? (
              <a key={`${source.name}${source.url}`} href={source.url} target="_blank" rel="noopener noreferrer nofollow">
                {content}
              </a>
            ) : (
              <div key={source.name}>{content}</div>
            );
          })}
        </Trace>
      </TraceCollapsibleContent>
    </TraceCollapsible>
  );
}

/** The data lookups the assistant ran for one answer, as Trace lines with their sources. */
export function ToolTrace({ parts }: { parts: ToolPart[] }) {
  return (
    <Trace aria-label="Consultas del asistente">
      {parts.map((part) => (
        <ToolLine key={part.toolCallId} part={part} />
      ))}
    </Trace>
  );
}
