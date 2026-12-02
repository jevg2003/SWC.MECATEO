import type { ToolSet } from "ai";
import type { Scope, ScopePage } from "@/contracts/assistant";

/** Tools that read the data of each screen. Tools in no list (web search) are never removed by the screen scope. */
export const TOOLS_BY_PAGE: Record<ScopePage, readonly string[]> = {
  mercado: ["get_market_snapshot", "get_trm", "get_price_history", "get_seasonality", "get_alerts"],
  precio: ["get_price_band", "get_pmp_breakdown", "get_costs_and_contracts", "propose_contract", "propose_costs"],
  operaciones: ["get_operations_summary", "propose_operation"],
  competencia: ["get_competition", "propose_competitor_price"],
  entorno: ["get_news"],
};

const DOCUMENT_TOOL = "search_documents";

/** Keeps only the tools the person allowed. It can only remove tools: it never adds one or widens a role. */
export function scopeTools(tools: ToolSet, scope: Scope | undefined): ToolSet {
  if (!scope) return tools;
  const allowedPages = scope.pages ? new Set(scope.pages) : undefined;
  const blocked = new Set<string>();
  if (!scope.documents) blocked.add(DOCUMENT_TOOL);
  if (allowedPages) {
    for (const [page, names] of Object.entries(TOOLS_BY_PAGE) as [ScopePage, readonly string[]][]) {
      if (!allowedPages.has(page)) names.forEach((name) => blocked.add(name));
    }
    // A tool that several screens share stays while any of them is allowed.
    for (const page of allowedPages) TOOLS_BY_PAGE[page].forEach((name) => blocked.delete(name));
  }
  return Object.fromEntries(Object.entries(tools).filter(([name]) => !blocked.has(name)));
}
