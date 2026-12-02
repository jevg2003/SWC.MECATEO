// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_ATTACHMENT_BYTES } from "@/contracts/assistant";
import { useAssistantUi } from "@/stores/assistant-ui.store";
import { useChatStore } from "@/stores/chat.store";
import { attachFile, checkFile } from "./attachments-api";
import { AttachmentChips } from "./attachment-chips";
import { ContextPanel } from "./context-panel";

const file = (name: string, size = 10) => new File([new Uint8Array(size)], name);

beforeEach(() => {
  useAssistantUi.setState({ attachments: [], view: { kind: "chat" } });
  useChatStore.setState({ scope: { documents: true, pages: ["mercado", "precio", "operaciones", "competencia", "entorno"] }, webSearch: false });
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:x", revokeObjectURL: () => {} }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("checkFile", () => {
  it.each([
    ["a.exe", 10, 0, "Solo se admiten archivos PDF, TXT y Markdown."],
    ["x.constructor", 10, 0, "Solo se admiten archivos PDF, TXT y Markdown."],
    ["a.pdf", 0, 0, "El archivo está vacío."],
    ["a.pdf", MAX_ATTACHMENT_BYTES + 1, 0, "El archivo supera 5 MB."],
    ["a.pdf", 10, 3, "Puede adjuntar hasta 3 archivos."],
  ])("refuses %s (%i bytes, %i attached)", (name, size, attached, message) => {
    expect(checkFile(file(name, size), attached)).toBe(message);
  });

  it("accepts a PDF, a text file and a Markdown file", () => {
    for (const name of ["a.pdf", "b.TXT", "c.md"]) expect(checkFile(file(name), 0)).toBeNull();
  });
});

describe("attachFile", () => {
  it("reads the text on the server and marks the file ready, without keeping it there", async () => {
    const fetchMock = vi.fn(async () => Response.json({ name: "a.txt", text: "Hola", truncated: false }));
    vi.stubGlobal("fetch", fetchMock);
    await attachFile(file("a.txt"));
    const [saved] = useAssistantUi.getState().attachments;
    expect(saved).toMatchObject({ name: "a.txt", status: "ready", text: "Hola" });
    expect(fetchMock).toHaveBeenCalledWith("/api/assistant/attachment?name=a.txt", expect.objectContaining({ method: "POST" }));
  });

  it("shows the reason when the server cannot read it", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ message: "No se pudo leer el PDF." }, { status: 422 })));
    await attachFile(file("a.pdf"));
    expect(useAssistantUi.getState().attachments[0]).toMatchObject({ status: "error", error: "No se pudo leer el PDF." });
  });

  it("does not call the server for a file that is not allowed", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await attachFile(file("a.exe"));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(useAssistantUi.getState().attachments[0]?.status).toBe("error");
  });
});

describe("AttachmentChips", () => {
  it("opens a ready file and removes it", async () => {
    useAssistantUi.setState({ attachments: [{ id: "1", name: "contrato.pdf", size: 2048, status: "ready", text: "x" }] });
    const user = userEvent.setup();
    render(<AttachmentChips />);
    await user.click(screen.getByRole("button", { name: "Ver contrato.pdf" }));
    expect(useAssistantUi.getState().view).toEqual({ kind: "file", id: "1" });
    await user.click(screen.getByRole("button", { name: "Quitar contrato.pdf" }));
    expect(useAssistantUi.getState().attachments).toHaveLength(0);
    expect(useAssistantUi.getState().view).toEqual({ kind: "chat" });
  });
});

describe("ContextPanel", () => {
  it("narrows the screens, turns documents and the internet on or off", async () => {
    const user = userEvent.setup();
    render(<ContextPanel />);
    await user.click(screen.getByRole("checkbox", { name: "Operaciones" }));
    expect(useChatStore.getState().scope.pages).not.toContain("operaciones");
    await user.click(screen.getByRole("switch", { name: "Documentos de la empresa" }));
    expect(useChatStore.getState().scope.documents).toBe(false);
    await user.click(screen.getByRole("switch", { name: "Internet" }));
    await waitFor(() => expect(useChatStore.getState().webSearch).toBe(true));
  });
});

describe("Composer with a file being read", () => {
  it("does not send until the file is read, and says why", async () => {
    const { Composer } = await import("./composer");
    useAssistantUi.setState({ attachments: [{ id: "1", name: "a.txt", size: 10, status: "reading" }] });
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<Composer onSubmit={onSubmit} />);
    await user.type(screen.getByLabelText("Mensaje para el asistente"), "hola");
    expect(screen.getByRole("button", { name: "Enviar mensaje" })).toBeDisabled();
    expect(screen.getByText("Espere a que termine de leer el archivo.")).toBeInTheDocument();
    await user.keyboard("{Enter}");
    expect(onSubmit).not.toHaveBeenCalled();

    useAssistantUi.setState({ attachments: [{ id: "1", name: "a.txt", size: 10, status: "ready", text: "x" }] });
    await waitFor(() => expect(screen.getByRole("button", { name: "Enviar mensaje" })).toBeEnabled());
    await user.click(screen.getByRole("button", { name: "Enviar mensaje" }));
    expect(onSubmit).toHaveBeenCalledWith("hola");
  });
});
