// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { UIMessage } from "ai";
import { afterEach, describe, expect, it } from "vitest";
import { ChatMessage } from "./chat-message";

afterEach(cleanup);

const answer = (metadata?: unknown): UIMessage =>
  ({ id: "a1", role: "assistant", parts: [{ type: "text", text: "Respuesta" }], metadata }) as UIMessage;

const renderAnswer = (message: UIMessage) =>
  render(<ChatMessage message={message} canRegenerate={false} streaming={false} onFeedback={() => {}} onRegenerate={() => {}} />);

describe("ChatMessage provider note", () => {
  it("says the backup provider answered, without internet search", () => {
    renderAnswer(answer({ provider: "openrouter", fallback: true }));
    expect(screen.getByText("Respondió con OpenRouter (respaldo): sin búsqueda en internet.")).toBeInTheDocument();
  });

  it.each([["no metadata", undefined], ["the primary provider", { provider: "openai", fallback: false }]])("shows no note for %s", (_name, metadata) => {
    renderAnswer(answer(metadata));
    expect(screen.queryByText(/OpenRouter/)).toBeNull();
  });
});

describe("ChatMessage thinking block", () => {
  const withSteps = (parts: unknown[]) => ({ id: "a2", role: "assistant", parts }) as UIMessage;
  const tool = (name: string) => ({ type: `tool-${name}`, toolCallId: name, state: "output-available", input: {}, output: { status: "ok" } });

  it("folds the lookups and the reasoning into one block, before the answer", () => {
    renderAnswer(withSteps([tool("get_trm"), tool("get_alerts"), { type: "reasoning", text: "La TRM subió." }, { type: "text", text: "Respuesta" }]));
    expect(screen.getAllByText("Cómo lo pensó")).toHaveLength(1);
    expect(screen.getByText(/2 consultas/)).toBeInTheDocument();
    expect(screen.getByText("La TRM subió.")).toBeInTheDocument();
    expect(screen.getByText("Respuesta")).toBeInTheDocument();
  });

  it("shows no block when the answer used no lookup and had no reasoning", () => {
    renderAnswer(answer());
    expect(screen.queryByText("Cómo lo pensó")).toBeNull();
  });
});
