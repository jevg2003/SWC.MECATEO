"use client";

import { getToolName, type UIMessage } from "ai";
import { CheckIcon, CopyIcon, RefreshCwIcon, ThumbsDownIcon, ThumbsUpIcon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Button } from "@/components/ui/button";
import { Message, MessageContent, MessageFooter } from "@/components/ui/message";
import type { Feedback } from "@/stores/chat.store";
import { AnswerText } from "./answer-text";
import { checkGrounding } from "./grounding";
import { ProposalCard, proposalOf } from "./proposal-card";
import { visualOf } from "./visuals";
import { isToolPart, ToolTrace, type ToolPart } from "./tool-trace";

/** Set by `/api/chat` on each answer: which provider wrote it, and whether it was the backup one. */
export function usedBackupProvider(message: UIMessage): boolean {
  const metadata = message.metadata as { provider?: unknown; fallback?: unknown } | undefined;
  return metadata?.fallback === true && metadata.provider === "openrouter";
}

export const messageText = (message: UIMessage) =>
  message.parts.map((part) => (part.type === "text" ? part.text : "")).join("").trim();

interface Props {
  message: UIMessage;
  /** Only the last answer can be regenerated. */
  canRegenerate: boolean;
  /** True while this answer is still arriving. */
  streaming: boolean;
  feedback?: Feedback;
  /** What the person wrote or attached in this conversation: figures taken from it are not invented. */
  evidence?: readonly string[];
  onFeedback(value: Feedback | null): void;
  onRegenerate(): void;
}

/** The lookups and, when the provider sends it, the reasoning behind one answer, folded into a single block. */
function ThinkingBlock({ tools, reasoning }: { tools: ToolPart[]; reasoning: string }) {
  const running = tools.some((tool) => tool.state === "input-streaming" || tool.state === "input-available");
  return (
    <details open className="rounded-[10px] border bg-muted/40 px-3">
      <summary className="flex min-h-9 cursor-pointer items-center gap-2 text-[13.5px] font-medium">
        Cómo lo pensó
        {tools.length > 0 && (
          <span className="font-normal text-muted-foreground">
            · {running ? "consultando…" : `${tools.length} ${tools.length === 1 ? "consulta" : "consultas"}`}
          </span>
        )}
      </summary>
      <div className="flex flex-col gap-2 pb-2.5">
        {tools.length > 0 && <ToolTrace parts={tools} />}
        {reasoning && <p className="text-[13px] whitespace-pre-wrap text-muted-foreground">{reasoning}</p>}
      </div>
    </details>
  );
}

/** What each lookup of this answer returned, as text. */
const toolOutputs = (message: UIMessage) =>
  message.parts.flatMap((part) => (isToolPart(part) && part.state === "output-available" ? [JSON.stringify(part.output)] : []));

function AssistantParts({ message }: { message: UIMessage }) {
  const tools = message.parts.filter(isToolPart);
  const reasoning = message.parts
    .map((part) => (part.type === "reasoning" ? part.text : ""))
    .filter(Boolean)
    .join("\n\n")
    .trim();
  const blocks: ReactNode[] = [];
  let placed = false;
  message.parts.forEach((part, index) => {
    if ((isToolPart(part) || part.type === "reasoning") && !placed) {
      placed = true;
      if (tools.length > 0 || reasoning) blocks.push(<ThinkingBlock key="thinking" tools={tools} reasoning={reasoning} />);
    }
    // A proposal is shown as a card with its buttons, wherever its tool call sits in the answer.
    if (isToolPart(part) && part.state === "output-available" && getToolName(part).startsWith("propose_")) {
      const proposal = proposalOf(part.output);
      if (proposal) blocks.push(<ProposalCard key={`proposal-${part.toolCallId}`} proposal={proposal} />);
    } else if (isToolPart(part) && part.state === "output-available") {
      // Data the assistant queried is drawn as a component (chart, band, prices, table) from the tool result itself.
      const visual = visualOf(getToolName(part), part.output, part.input);
      if (visual) blocks.push(<div key={`visual-${part.toolCallId}`}>{visual}</div>);
    } else if (part.type === "text" && part.text.trim()) {
      blocks.push(
        <Bubble key={`text-${index}`} variant="ghost">
          <BubbleContent>
            <AnswerText text={part.text} />
          </BubbleContent>
        </Bubble>,
      );
    }
  });
  return <>{blocks}</>;
}

export function ChatMessage({ message, canRegenerate, streaming, feedback, evidence = [], onFeedback, onRegenerate }: Props) {
  const [copied, setCopied] = useState(false);
  const text = messageText(message);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(id);
  }, [copied]);

  if (message.role === "user") {
    return (
      <Message align="end">
        <MessageContent>
          <Bubble variant="muted">
            <BubbleContent>{text}</BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    );
  }

  const check = text && !streaming ? checkGrounding(text, [...toolOutputs(message), ...evidence]) : null;

  return (
    <Message>
      <MessageContent>
        <AssistantParts message={message} />
        {check && check.ungrounded.length > 0 && (
          <p role="note" className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-[13px] text-warning-foreground">
            <strong className="font-semibold">Verifique estas cifras:</strong> {check.ungrounded.join(", ")}. No aparecen en las consultas ni en los archivos de esta conversación; pueden ser cálculos del asistente o datos de la pantalla.
          </p>
        )}
        {check && check.checked > 0 && check.ungrounded.length === 0 && (
          <p className="text-xs text-muted-foreground">Cada cifra aparece en las consultas o archivos de esta conversación. Verifique que sea la que corresponde.</p>
        )}
        {text && !streaming && usedBackupProvider(message) && (
          <p className="text-xs text-muted-foreground">Respondió con OpenRouter (respaldo): sin búsqueda en internet.</p>
        )}
        {text && !streaming && (
          <MessageFooter className="gap-0.5">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={copied ? "Respuesta copiada" : "Copiar respuesta"}
              title={copied ? "Copiada" : "Copiar"}
              onClick={() => {
                void navigator.clipboard?.writeText?.(text);
                setCopied(true);
              }}
            >
              {copied ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
            </Button>
            {canRegenerate && (
              <Button type="button" variant="ghost" size="icon-xs" aria-label="Generar de nuevo" title="Generar de nuevo" onClick={onRegenerate}>
                <RefreshCwIcon aria-hidden="true" />
              </Button>
            )}
            <Button
              type="button"
              variant={feedback === "up" ? "secondary" : "ghost"}
              size="icon-xs"
              aria-label="Respuesta útil"
              title="Respuesta útil"
              aria-pressed={feedback === "up"}
              onClick={() => onFeedback(feedback === "up" ? null : "up")}
            >
              <ThumbsUpIcon aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant={feedback === "down" ? "secondary" : "ghost"}
              size="icon-xs"
              aria-label="Respuesta poco útil"
              title="Respuesta poco útil"
              aria-pressed={feedback === "down"}
              onClick={() => onFeedback(feedback === "down" ? null : "down")}
            >
              <ThumbsDownIcon aria-hidden="true" />
            </Button>
          </MessageFooter>
        )}
      </MessageContent>
    </Message>
  );
}
