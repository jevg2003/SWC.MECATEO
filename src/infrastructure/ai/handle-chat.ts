import {
  AISDKError,
  APICallError,
  RetryError,
  convertToModelMessages,
  stepCountIs,
  streamText,
  type LanguageModel,
  type ToolSet,
  type UIMessage,
} from "ai";
import { z } from "zod";
import { MAX_MESSAGES, MESSAGE_MAX } from "@/contracts/shared/chat";
import { bogotaDateKey } from "@/core/time/bogota";
import type { Actor, ActorResult } from "@/server/context";
import { attachmentSchema, MAX_ATTACHMENTS, scopeSchema } from "@/contracts/assistant";
import { scopeTools } from "./scope";
import { fitsPageContextBudget, pageContextSchema, type PageContext } from "./page-context";
import { buildSystemPrompt, type PromptCompany } from "./system-prompt";

export { MAX_MESSAGES };
/** Tool-call rounds per answer. */
export const MAX_STEPS = 6;
/** Whole request body budget (bytes). */
// History (300 KB) + 3 attachments of 40 000 characters (up to 360 KB with accents) + the screen context.
export const MAX_BODY_BYTES = 700 * 1024;
const MAX_OUTPUT_TOKENS = 1500;

const messageSchema = z.object({
  id: z.string().max(100),
  role: z.enum(["user", "assistant"]),
  parts: z.array(z.object({ type: z.string().max(100) }).loose()).max(60),
});

/** The company, the role and the tools never come from the body: unknown keys are dropped. */
const requestSchema = z.object({
  messages: z.array(messageSchema).min(1).max(200),
  mode: z.enum(["page", "sheet"]),
  pageContext: z.unknown().optional(),
  /** Web search sends the query to a third party, so it is off unless the person turns it on. */
  webSearch: z.boolean().default(false),
  /** What the person lets the assistant read in this conversation. */
  scope: scopeSchema.optional(),
  /** Text of the files attached to this question: read in the browser or by `/api/assistant/attachment`. */
  attachments: z.array(attachmentSchema).max(MAX_ATTACHMENTS).default([]),
});

/** Only the text of previous turns reaches the model: the browser cannot inject tool calls or results. */
function textOnly(messages: z.infer<typeof messageSchema>[]) {
  return messages.flatMap((message) => {
    const parts = message.parts.flatMap((part) => (part.type === "text" && typeof part.text === "string" ? [{ type: "text" as const, text: part.text }] : []));
    return parts.length > 0 ? [{ id: message.id, role: message.role, parts }] : [];
  });
}

export type ProviderName = "openai" | "openrouter";

export interface ChatModel {
  model: LanguageModel;
  provider?: ProviderName;
  webSearchTools?: ToolSet;
}

export type ModelLookup =
  | (ChatModel & {
      ok: true;
      /** Tried when the primary fails before streaming anything, for a reason that means it is unavailable. */
      fallback?: ChatModel;
      /** The primary key is missing, so the answering provider is already the fallback. */
      usingFallback?: boolean;
    })
  | { ok: false; message: string };

export interface ChatDeps {
  /** Who is asking, with the company and role of their membership. */
  actor(request: Request): Promise<ActorResult>;
  company(actor: Actor): Promise<PromptCompany>;
  resolve(): ModelLookup;
  tools(actor: Actor): ToolSet;
}

const json = (status: number, error: string) => Response.json({ error }, { status });

const RATE_LIMIT_MESSAGE = "Hay demasiadas consultas en este momento. Espere un poco y vuelva a intentarlo.";
const GENERIC_MESSAGE = "No pude responder en este momento. Vuelva a intentarlo.";

/** Short Spanish text for the user; never includes provider details or keys. */
export function describeChatError(error: unknown): string {
  if (APICallError.isInstance(error) && error.statusCode === 429) return RATE_LIMIT_MESSAGE;
  const status = (error as { statusCode?: unknown } | null)?.statusCode;
  if (status === 429) return RATE_LIMIT_MESSAGE;
  if (status === 401 || status === 403) return "El proveedor de IA rechazó la clave configurada en el servidor.";
  return GENERIC_MESSAGE;
}

const FALLBACK_STATUSES = new Set([401, 402, 403, 429]);

function statusOf(error: unknown): number | undefined {
  const status = (error as { statusCode?: unknown } | null)?.statusCode;
  return typeof status === "number" ? status : undefined;
}

/**
 * True when the failure means the provider is unavailable (bad or exhausted key, rate limit, server or
 * network trouble). Other 4xx errors are request problems that would fail the same way elsewhere.
 */
export function shouldFallBack(error: unknown): boolean {
  const cause = RetryError.isInstance(error) ? error.lastError : error;
  const status = statusOf(cause);
  if (status !== undefined) return FALLBACK_STATUSES.has(status) || status >= 500;
  // No HTTP status: network errors and timeouts. Other SDK errors (bad prompt, no such tool) are not provider outages.
  return !AISDKError.isInstance(cause) || APICallError.isInstance(cause);
}

interface OpenedStream {
  result: ReturnType<typeof streamText>;
  /** Set when the stream failed before producing any output. */
  error?: unknown;
}

/** Starts a stream and waits for its first real part, so a failure before any output can still be retried elsewhere. */
async function openStream(options: Parameters<typeof streamText>[0]): Promise<OpenedStream> {
  const result = streamText(options);
  const reader = result.fullStream.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return { result };
      if (value.type === "start" || value.type === "start-step") continue;
      return value.type === "error" ? { result, error: value.error } : { result };
    }
  } finally {
    // Only this peeking branch is cancelled; the response reads its own branch of the same stream.
    void reader.cancel().catch(() => undefined);
  }
}

/** POST /api/chat: validates the request, then streams the answer with read-only tools. */
export async function handleChat(request: Request, deps: ChatDeps): Promise<Response> {
  const who = await deps.actor(request);
  if (who.type === "denied") return json(who.denial.status, who.denial.message);
  const { actor } = who;

  const lookup = deps.resolve();
  if (!lookup.ok) return json(503, lookup.message);

  const raw = await request.text();
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return json(413, "La solicitud es demasiado grande.");

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json(400, "La solicitud no es válida.");
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return json(400, "La solicitud no es válida.");
  const { messages, mode, pageContext: rawContext, webSearch, scope, attachments } = parsed.data;

  let pageContext: PageContext | undefined;
  if (rawContext !== undefined && mode === "sheet") {
    if (!fitsPageContextBudget(rawContext)) return json(413, "El contexto de la pantalla es demasiado grande.");
    const context = pageContextSchema.safeParse(rawContext);
    if (!context.success) return json(400, "El contexto de la pantalla no es válido.");
    pageContext = context.data;
  }

  let recent = textOnly(messages).slice(-MAX_MESSAGES);
  while (recent.length > 0 && recent[0].role !== "user") recent = recent.slice(1);
  if (recent.length === 0) return json(400, "La solicitud no es válida.");

  const question = recent.findLast((message) => message.role === "user")!;
  if (question.parts.reduce((length, part) => length + part.text.length, 0) > MESSAGE_MAX) return json(413, "El mensaje es demasiado largo.");

  const company = await deps.company(actor);
  const today = bogotaDateKey(new Date());

  const attempt = (candidate: ChatModel, willFallBack: boolean) => {
    const webTools = webSearch ? (candidate.webSearchTools ?? {}) : {};
    const hasWeb = Object.keys(webTools).length > 0;
    // With the web open, injected text could leak figures into a search or URL, so no Administrator tool is offered.
    const tools: ToolSet = { ...scopeTools(deps.tools(hasWeb ? { ...actor, role: "USER" } : actor), scope), ...webTools };
    return convertToModelMessages(recent as UIMessage[], { tools }).then((modelMessages) =>
      openStream({
        model: candidate.model,
        instructions: buildSystemPrompt({ mode, role: actor.role, company, today, pageContext, attachments, webSearch: hasWeb, webSearchUnavailable: webSearch && !hasWeb }),
        messages: modelMessages,
        tools,
        stopWhen: stepCountIs(MAX_STEPS),
        maxOutputTokens: MAX_OUTPUT_TOKENS,
        abortSignal: request.signal,
        // With a fallback ready, fail fast instead of retrying the same provider with backoff.
        ...(willFallBack ? { maxRetries: 0 } : {}),
      }),
    );
  };

  const respond = ({ result }: OpenedStream, candidate: ChatModel, fallbackUsed: boolean) => {
    const headers: Record<string, string> = {};
    if (candidate.provider) headers["x-ai-provider"] = candidate.provider;
    if (fallbackUsed) headers["x-ai-fallback"] = "1";
    return result.toUIMessageStreamResponse({
      onError: describeChatError,
      headers,
      // Lets the UI tell which provider wrote each answer, so it can say when web search was not available.
      messageMetadata: ({ part }) => (part.type === "start" && candidate.provider ? { provider: candidate.provider, fallback: fallbackUsed } : undefined),
    });
  };

  const fallback = lookup.fallback;
  const first = await attempt(lookup, fallback !== undefined);
  if (!fallback || first.error === undefined || request.signal.aborted || !shouldFallBack(first.error)) {
    return respond(first, lookup, lookup.usingFallback === true);
  }

  // Logs the provider names and the HTTP status only: never keys, prompts or provider messages.
  console.warn(`[ai] ${lookup.provider ?? "primary"} unavailable (status ${statusOf(first.error) ?? "none"}); answering with ${fallback.provider ?? "fallback"}`);
  return respond(await attempt(fallback, false), fallback, true);
}
