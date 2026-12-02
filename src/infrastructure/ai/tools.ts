import { tool, type ToolSet } from "ai";
import Decimal from "decimal.js";
import { z } from "zod";
import { alertsOutput } from "@/contracts/alerts";
import { addPriceInput, competitionOutput } from "@/contracts/competition";
import { historyOutput } from "@/contracts/history";
import { listOperationsOutput, operationInputSchema, type Operation } from "@/contracts/operations";
import { bandInput, bandUserOutput } from "@/contracts/pricing";
import { contractsOutput, pricingDetailOutput } from "@/contracts/pricing-admin";
import { evidenceSchema, type ProposalKind } from "@/contracts/proposals";
import { AppError } from "@/contracts/shared/errors";
import { seasonalityOutput } from "@/contracts/seasonality";
import { marketIndicatorIdSchema, marketSnapshotOutput, type MarketIndicator, type MarketIndicatorId } from "@/contracts/shared/market";
import { costStructureSchema } from "@/core/pricing/cost-structure";
import { saleContractSchema } from "@/core/pricing/sale-contract";
import { addDaysToKey, bogotaDateKey } from "@/core/time/bogota";
import type { NewsResponse } from "@/infrastructure/sources/rss/service";
import type { Actor } from "@/server/context";
import type { Db } from "@/server/db/client";
import { getCompetition } from "@/server/competition/competition";
import { getHistory } from "@/server/history/history";
import { getSeasonality } from "@/server/history/seasonality";
import { getMarketSnapshot } from "@/server/market/snapshot";
import { listOperations } from "@/server/operations/operations";
import { listContracts, pricingDetail } from "@/server/pricing/admin";
import { createProposal } from "@/server/proposals/proposals";
import { bandOptions, readUserBand } from "@/server/pricing/user-band";
import { searchDocuments } from "@/server/rag/documents";
import type { Embed } from "@/server/rag/embed";
import { listAlerts } from "@/server/signals/alerts";
import { wrapUntrusted } from "./untrusted";

/** Everything the tools read. Injected so tests never touch the network. */
export interface CoffeeToolDeps {
  db: Db;
  now(): Date;
  news(limit: number): Promise<NewsResponse>;
  embed: Embed;
}

export type ToolOutput =
  | { status: "ok"; data: unknown; provenance?: Array<{ sourceId: string; attribution: string; url: string; fetchedAt: string }> }
  | { status: "empty" | "error"; message: string };

const GENERIC_FAILURE = "No pude consultar estos datos.";
/** shortcut: the summary reads at most this many pages of 50 operations; aggregate in SQL when a company passes it. */
const MAX_OPERATION_PAGES = 20;
const RECENT_OPERATIONS = 10;

/** Marks the output of every tool as untrusted data before it reaches the model. */
const toModelOutput = ({ output }: { output: unknown }) => ({
  type: "text" as const,
  value: wrapUntrusted("tool_result", JSON.stringify(output)),
});

/**
 * One read-only tool. A failure never carries its message to the model or the browser: it may quote stored
 * values (a validation error of the cost structure, for example). `AppError` messages are written for the person.
 */
function readTool<I extends z.ZodType>(name: string, description: string, inputSchema: I, read: (input: z.infer<I>) => Promise<ToolOutput>) {
  return tool({
    description,
    inputSchema: inputSchema as z.ZodType<z.infer<I>>,
    execute: async (input): Promise<ToolOutput> => {
      try {
        return await read(input);
      } catch (error) {
        if (error instanceof AppError) return { status: "error", message: error.message };
        console.error(`[ai tool ${name}] ${error instanceof Error ? error.name : "unknown error"}`);
        return { status: "error", message: GENERIC_FAILURE };
      }
    },
    toModelOutput,
  });
}

const empty = (message: string): ToolOutput => ({ status: "empty", message });

/**
 * Coffee tools of one person: lookups, and `propose_*` tools that only store a pending proposal for the person to
 * confirm (they never write business data). The company and the role come from the server's actor, never from the
 * model or the browser. Costs, contracts and the exact PMP are not registered at all for a User.
 */
export function createCoffeeTools(actor: Actor, deps: CoffeeToolDeps): ToolSet {
  const { db, now } = deps;
  const { companyId } = actor;

  const snapshot = async () => marketSnapshotOutput.parse(await getMarketSnapshot(db, now(), actor));
  const sourceOf = (indicator: MarketIndicator) => ({
    sourceId: indicator.id,
    attribution: indicator.source,
    url: indicator.sourceUrl,
    fetchedAt: now().toISOString(),
  });
  /** `enteredBy` is a person's email: it stays here. */
  const publicIndicator = ({ enteredBy: _enteredBy, ...indicator }: MarketIndicator) => indicator;

  const history = async (indicator: MarketIndicatorId, days: number): Promise<ToolOutput> => {
    const to = bogotaDateKey(now());
    const result = historyOutput.parse(await getHistory(db, { indicator, from: addDaysToKey(to, 1 - days), to, view: "range" }, now()));
    const points = result.series.flatMap((series) => series.points);
    if (!points.some((point) => point.value !== null)) return empty("No hay datos en ese periodo.");
    return { status: "ok", data: { indicator, unit: result.unit, points: points.map(({ date, value }) => ({ date, value })) } };
  };
  const days = z.number().int().min(1).max(365);

  const allOperations = async () => {
    const items: Operation[] = [];
    let total = 0;
    for (let page = 1; page <= MAX_OPERATION_PAGES; page++) {
      const result = listOperationsOutput.parse(await listOperations(db, page, actor));
      items.push(...result.items);
      total = result.total;
      if (items.length >= total || result.items.length === 0) break;
    }
    return { items, truncated: items.length < total };
  };

  /** Stores a pending proposal; the person applies or discards it in the chat. Nothing of the business changes here. */
  const proposeTool = <I extends z.ZodType<{ evidence: unknown }>>(name: string, description: string, schema: I, kind: ProposalKind, payloadOf: (input: z.infer<I>) => unknown) =>
    readTool(name, description, schema, async (input) => {
      const { id, rows } = await createProposal(db, actor, { kind, payload: payloadOf(input), evidence: input.evidence }, now());
      return {
        status: "ok",
        data: { proposalId: id, kind, status: "pending", rows, evidence: input.evidence, note: "Nada se ha guardado todavía: la persona debe confirmar con el botón Aplicar." },
      };
    });
  const EVIDENCE = "evidence: what backs it, a literal quote of the person's message, or the attachment name and the quoted span of its text. Never invent it.";

  const shared = {
    propose_operation: proposeTool(
      "propose_operation",
      `Prepares a coffee purchase or sale for the person to confirm. Use it when the person dictates one ("compré 40 cargas a 2.140.000 a Juan") or attaches a file with one. It does NOT save it: tell the person it still needs their confirmation. Ask for any required field you do not have; never guess it. ${EVIDENCE}`,
      z.object({ operation: operationInputSchema, evidence: evidenceSchema }),
      "operation",
      ({ operation }) => operation,
    ),

    propose_competitor_price: proposeTool(
      "propose_competitor_price",
      `Prepares the price another buyer pays, for the person to confirm. Use it when the person reports one or attaches a file with it. Get competitorId from get_competition. It does NOT save it: tell the person it still needs their confirmation. ${EVIDENCE}`,
      z.object({ price: addPriceInput, evidence: evidenceSchema }),
      "competitor_price",
      ({ price }) => price,
    ),

    get_market_snapshot: readTool(
      "get_market_snapshot",
      "Latest TRM, FNC internal price (FR 94, COP per carga) and contract C close published by the FNC, each with its date, source and whether it is stale. The app has no pasilla price here.",
      z.object({}),
      async () => {
        const { indicators } = await snapshot();
        if (indicators.every((indicator) => indicator.value === null)) return empty("Todavía no hay precios cargados.");
        return { status: "ok", data: { indicators: indicators.map(publicIndicator) }, provenance: indicators.map(sourceOf) };
      },
    ),

    get_trm: readTool(
      "get_trm",
      "Colombian pesos per US dollar (TRM): the value in force and the daily values of the last days.",
      z.object({ days: days.default(30) }),
      async ({ days: window }) => {
        const current = (await snapshot()).indicators.find((indicator) => indicator.id === "TRM")!;
        const past = await history("TRM", window);
        if (current.value === null && past.status !== "ok") return empty("No hay datos de TRM.");
        return { status: "ok", data: { current: publicIndicator(current), history: past.status === "ok" ? past.data : null }, provenance: [sourceOf(current)] };
      },
    ),

    get_price_history: readTool(
      "get_price_history",
      "Daily history of TRM, FNC internal price FR 94 (FNC_FR94) or contract C close (KC_CLOSE). A null value is a missing day: never fill it in.",
      z.object({ indicator: marketIndicatorIdSchema, days: days.default(90) }),
      ({ indicator, days: window }) => history(indicator, window),
    ),

    get_seasonality: readTool(
      "get_seasonality",
      "Seasonality of FNC_FR94, TRM or KC_CLOSE by calendar month (average and change against the previous month, with the number of years), and the coffee harvest calendars of Colombia and Brazil with their source. A null average or change means the sample is too small (muestra insuficiente): never state a trend then. The calendars are not validated yet.",
      z.object({ indicator: marketIndicatorIdSchema.default("FNC_FR94") }),
      // The calendars stand on their own, so this is never empty.
      async ({ indicator }) => ({ status: "ok", data: seasonalityOutput.parse(await getSeasonality(db, indicator, now())) }),
    ),

    get_alerts: readTool("get_alerts", "Alerts of the company: current ones and the latest past ones, with the reason when there is no signal, the historical frequency (N of M cases, never a certainty) and the backtest.", z.object({}), async () => {
      const alerts = alertsOutput.parse(await listAlerts(db, companyId, actor.email, now()));
      if (alerts.current.length + alerts.history.length === 0) return empty("No hay alertas registradas.");
      return { status: "ok", data: { current: alerts.current, history: alerts.history.slice(0, 20) } };
    }),

    get_operations_summary: readTool(
      "get_operations_summary",
      "Coffee purchases and sales registered by the company: totals in kg per operation and coffee type, and the latest operations with their unit price.",
      z.object({}),
      async () => {
        const { items, truncated } = await allOperations();
        const active = items.filter((item) => !item.voidedAt);
        if (active.length === 0) return empty("No hay operaciones registradas.");
        const totals = [...Map.groupBy(active, (item) => `${item.operationType}|${item.coffeeType}`).values()].map((group) => ({
          operationType: group[0]!.operationType,
          coffeeType: group[0]!.coffeeType,
          count: group.length,
          kg: group.reduce((sum, item) => sum.plus(item.kg), new Decimal(0)).toString(),
        }));
        // Field by field: no counterparty, no email, no free text.
        const latest = active
          .slice(0, RECENT_OPERATIONS)
          .map(({ date, operationType, coffeeType, kg, fr, unitPrice, currency, priceUnit }) => ({ date, operationType, coffeeType, kg, fr, unitPrice, currency, priceUnit }));
        return { status: "ok", data: { totals, latest, truncated } };
      },
    ),

    get_price_band: readTool(
      "get_price_band",
      "Published purchase price band for a coffee type and yield factor (FR), in COP per carga and per kg, with the traffic light for an intended price. Call it without arguments to learn the valid coffee types and factors.",
      z.object({
        coffeeType: z.string().max(40).optional(),
        fr: z.number().int().min(80).max(130).optional(),
        price: z.string().max(20).optional().describe("Intended price, COP per carga, digits only"),
      }),
      async (input) => {
        if (input.coffeeType === undefined || input.fr === undefined) return { status: "ok", data: await bandOptions(db, companyId) };
        const query = bandInput.safeParse(input);
        if (!query.success) return { status: "error", message: "Datos de consulta no válidos." };
        return { status: "ok", data: bandUserOutput.parse(await readUserBand(db, companyId, query.data, now())) };
      },
    ),

    search_documents: readTool(
      "search_documents",
      "Passages of the documents the company uploaded (contracts, policies, minutes, manuals) closest to the question. Text only: prices and figures come from the other tools. Cite the title and upload date of every passage you use.",
      z.object({ query: z.string().trim().min(2).max(500), k: z.number().int().min(1).max(6).default(4) }),
      async ({ query, k }) => {
        const found = await searchDocuments(db, actor, query, k, deps.embed);
        if (found.length === 0) return empty("No hay documentos disponibles para consultar.");
        return { status: "ok", data: { passages: found.map(({ title, uploadedAt, text }) => ({ title, uploadedOn: bogotaDateKey(uploadedAt), text })) } };
      },
    ),

    get_competition: readTool(
      "get_competition",
      "Prices that other buyers pay (competitors of the company): last price per coffee type and point with its date, origin, confidence and whether it is stale, and how many competitors have current data.",
      z.object({}),
      async () => {
        const { competitors, coverage } = competitionOutput.parse(await getCompetition(db, actor, now()));
        if (competitors.length === 0) return empty("La empresa todavía no tiene competidores registrados.");
        return {
          status: "ok",
          data: {
            coverage,
            competitors: competitors.map(({ prices, ...competitor }) => ({
              ...competitor,
              prices: prices.map(({ enteredBy: _enteredBy, ...price }) => price),
            })),
          },
          provenance: competitors.flatMap((competitor) =>
            competitor.prices.flatMap((price) => (price.sourceUrl ? [{ sourceId: "competition", attribution: competitor.name, url: price.sourceUrl, fetchedAt: now().toISOString() }] : [])),
          ),
        };
      },
    ),

    get_news: readTool("get_news", "Recent coffee headlines (Colombia and international market). Titles and links only.", z.object({ limit: z.number().int().min(1).max(30).default(10) }), async ({ limit }) => {
      const response = await deps.news(150);
      if (response.items.length === 0) return empty("No hay titulares disponibles ahora.");
      const items = response.items.slice(0, limit).map(({ title, outlet, publishedAt, url }) => ({ title, outlet, publishedAt, url }));
      return {
        status: "ok",
        data: { items, sourcesMissing: response.feeds.filter((feed) => feed.status === "error").map((feed) => feed.outlet) },
        provenance: items.map(({ outlet, url }) => ({ sourceId: "news", attribution: outlet, url, fetchedAt: response.fetchedAt })),
      };
    }),
  } satisfies ToolSet;

  if (actor.role !== "ADMIN") return shared;

  return {
    ...shared,
    propose_contract: proposeTool(
      "propose_contract",
      `Administrator only. Prepares a sale contract (new, or a new version when contractId is given) for the person to confirm. It does NOT save it: tell the person it still needs their confirmation. ${EVIDENCE}`,
      z.object({ contractId: z.uuid().optional(), contract: saleContractSchema, evidence: evidenceSchema }),
      "contract",
      ({ contractId, contract }) => ({ ...(contractId && { contractId }), contract }),
    ),
    propose_costs: proposeTool(
      "propose_costs",
      `Administrator only. Prepares the company cost structure and minimum margin for the person to confirm. It does NOT save it: tell the person it still needs their confirmation. ${EVIDENCE}`,
      z.object({ costs: costStructureSchema, evidence: evidenceSchema }),
      "costs",
      ({ costs }) => ({ costs }),
    ),
    get_pmp_breakdown: readTool(
      "get_pmp_breakdown",
      "Administrator only. Maximum producer price (PMP) of the latest calculation per contract and factor, with its full breakdown.",
      z.object({}),
      async () => {
        const detail = pricingDetailOutput.parse(await pricingDetail(db, companyId));
        return detail.rows.length === 0 ? empty("Todavía no hay cálculos de precio.") : { status: "ok", data: detail };
      },
    ),
    get_costs_and_contracts: readTool("get_costs_and_contracts", "Administrator only. Current cost structure, margin and sale contracts of the company.", z.object({}), async () => {
      const { contracts, costs } = contractsOutput.parse(await listContracts(db, companyId));
      return { status: "ok", data: { costs, contracts: contracts.map(({ editedBy: _editedBy, ...contract }) => contract) } };
    }),
  } satisfies ToolSet;
}
