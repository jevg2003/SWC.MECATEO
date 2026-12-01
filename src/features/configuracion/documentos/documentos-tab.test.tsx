// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DocumentsPanel, type DocumentActions } from "./documentos-tab";

const actions = (): DocumentActions => ({ upload: vi.fn(async () => {}), setAudience: vi.fn(async () => {}), remove: vi.fn(async () => {}) });
const file = new File(["hola"], "manual.txt", { type: "text/plain" });

describe("DocumentsPanel", () => {
  afterEach(cleanup);

  it("uploads for Administrators unless the person publishes for everyone, after a warning", async () => {
    const calls = actions();
    render(<DocumentsPanel documents={[]} actions={calls} />);
    await userEvent.upload(screen.getByLabelText("Archivo"), file);
    await userEvent.click(screen.getByRole("button", { name: "Subir" }));
    expect(calls.upload).toHaveBeenLastCalledWith(file, "ADMIN");

    await userEvent.upload(screen.getByLabelText("Archivo"), file);
    await userEvent.click(screen.getByRole("checkbox"));
    expect(screen.getByRole("status")).toHaveTextContent("quienes no ven costos");
    await userEvent.click(screen.getByRole("button", { name: "Subir" }));
    expect(calls.upload).toHaveBeenLastCalledWith(file, "ALL");
  });

  it("needs a second click to publish an existing document", async () => {
    const calls = actions();
    const row = { id: "1", title: "contrato.pdf", audience: "ADMIN" as const, status: "ready" as const, error: null, createdAt: "2026-12-01T10:00:00.000Z" };
    render(<DocumentsPanel documents={[row]} actions={calls} />);
    await userEvent.click(screen.getByRole("button", { name: "Publicar para todos" }));
    expect(calls.setAudience).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Confirmar publicación" }));
    expect(calls.setAudience).toHaveBeenCalledWith("1", "ALL");
  });
});
