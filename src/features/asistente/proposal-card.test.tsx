// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { UIMessage } from "ai";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChatMessage } from "./chat-message";
import { proposalOf } from "./proposal-card";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const ID = "00000000-0000-4000-8000-0000000000aa";
const output = {
  status: "ok",
  data: {
    proposalId: ID,
    kind: "operation",
    status: "pending",
    rows: [{ label: "Contraparte", value: "Juan" }, { label: "Cantidad", value: "40 carga" }],
    evidence: { source: "message", quote: "compré 40 cargas a Juan" },
  },
};
const message = { id: "a", role: "assistant", parts: [{ type: "tool-propose_operation", toolCallId: "t1", state: "output-available", input: {}, output }, { type: "text", text: "Preparé la compra; falta su confirmación." }] } as unknown as UIMessage;
const renderMessage = () => render(<ChatMessage message={message} canRegenerate={false} streaming={false} onFeedback={() => {}} onRegenerate={() => {}} />);
const answer = (body: unknown, status = 200) => vi.fn(async (..._args: [string, RequestInit?]) => Response.json(body, { status }));

describe("proposal card", () => {
  it("shows the filled fields and two buttons", () => {
    renderMessage();
    expect(screen.getByText("Contraparte")).toBeInTheDocument();
    expect(screen.getByText("Juan")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Aplicar" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Descartar" })).toBeInTheDocument();
  });

  it("Aplicar posts the id and then shows a one-line confirmation without the buttons", async () => {
    const fetchMock = answer({ id: ID, status: "applied" });
    vi.stubGlobal("fetch", fetchMock);
    renderMessage();
    await userEvent.click(screen.getByRole("button", { name: "Aplicar" }));
    expect(await screen.findByText("Listo: quedó registrado.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]![0]).toBe("/api/proposals/apply");
    expect(JSON.parse(String(fetchMock.mock.calls[0]![1]?.body))).toEqual({ id: ID });
    expect(screen.queryByRole("button", { name: "Aplicar" })).toBeNull();
  });

  it("Descartar posts to reject", async () => {
    const fetchMock = answer({ id: ID, status: "rejected" });
    vi.stubGlobal("fetch", fetchMock);
    renderMessage();
    await userEvent.click(screen.getByRole("button", { name: "Descartar" }));
    expect(await screen.findByText("Descartado: no se guardó nada.")).toBeInTheDocument();
    expect(fetchMock.mock.calls[0]![0]).toBe("/api/proposals/reject");
  });

  it("a refusal of the server shows its message and keeps the buttons", async () => {
    vi.stubGlobal("fetch", answer({ code: "CONFLICT", message: "Esta propuesta ya fue aplicada o descartada" }, 409));
    renderMessage();
    await userEvent.click(screen.getByRole("button", { name: "Aplicar" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Esta propuesta ya fue aplicada o descartada"));
    expect(screen.getByRole("button", { name: "Aplicar" })).toBeEnabled();
  });

  it("an error or empty tool result draws no card", () => {
    expect(proposalOf({ status: "error", message: "Faltan datos" })).toBeNull();
    expect(proposalOf(null)).toBeNull();
    expect(proposalOf(output)).toMatchObject({ id: ID, kind: "operation" });
  });
});
