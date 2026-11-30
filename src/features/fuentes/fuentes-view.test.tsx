// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FuenteGroup } from "./build-rows";
import { CATALOG } from "./catalog";

const state: { groups: FuenteGroup[] } = { groups: [] };
vi.mock("./use-fuentes", () => ({
  useFuentes: () => ({ groups: state.groups, total: state.groups.reduce((sum, group) => sum + group.rows.length, 0) }),
}));

import { FuentesView } from "./fuentes-view";

afterEach(() => {
  cleanup();
  state.groups = [];
});

describe("FuentesView", () => {
  it("shows an empty state when there are no sources", () => {
    render(<FuentesView />);
    expect(screen.getByText("No hay fuentes configuradas")).toBeInTheDocument();
  });

  it("shows facts, last error kind and flag, and retries one source on its own", async () => {
    const retry = vi.fn();
    const other = vi.fn();
    state.groups = [
      {
        id: "g",
        title: "Grupo",
        rows: [
          {
            entry: CATALOG.trm,
            snapshot: { state: "error", error: { kind: "rate_limited", message: "La TRM limitó las consultas." }, retry },
          },
          { entry: CATALOG.googleNews, snapshot: { state: "disabled", retry: other }, flag: false },
          { entry: CATALOG.fnc, snapshot: { state: "ok", lastSuccess: Date.UTC(2026, 9, 20, 15, 0), retry: vi.fn() } },
        ],
      },
    ];
    render(<FuentesView />);

    const trm = screen.getByText("TRM").closest("li") as HTMLElement;
    expect(within(trm).getByText("Con error")).toBeInTheDocument();
    expect(within(trm).getAllByText(/Límite de consultas/).length).toBeGreaterThan(0);
    expect(within(trm).getAllByText(/La TRM limitó las consultas\./).length).toBeGreaterThan(0);
    expect(within(trm).getByText("CC BY-SA 4.0")).toBeInTheDocument();
    expect(within(trm).getByText("Navegador")).toBeInTheDocument();

    await userEvent.click(within(trm).getByRole("button", { name: "Reintentar TRM" }));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(other).not.toHaveBeenCalled();

    const google = screen.getByText("Google News").closest("li") as HTMLElement;
    expect(within(google).getByText("Desactivada", { selector: "[data-slot=item-title]" })).toBeInTheDocument();
    expect(within(google).getByText("Proxy del servidor")).toBeInTheDocument();

    const fnc = screen.getByText("Precio interno y contrato C (FNC)").closest("li") as HTMLElement;
    expect(within(fnc).getByText("Funcionando")).toBeInTheDocument();
    expect(within(fnc).getByText("Ninguno")).toBeInTheDocument();
  });

  it("shows a loading state per source while it is pending", () => {
    state.groups = [{ id: "g", title: "Grupo", rows: [{ entry: CATALOG.trm, snapshot: { state: "pending" } }] }];
    render(<FuentesView />);
    expect(screen.getByText("Consultando", { selector: "[data-slot=badge], span" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Reintentar/ })).not.toBeInTheDocument();
  });

  it("summarizes how many enabled sources work, leaving disabled ones out", () => {
    state.groups = [
      {
        id: "g",
        title: "Grupo",
        rows: [
          { entry: CATALOG.trm, snapshot: { state: "ok", retry: vi.fn() } },
          { entry: CATALOG.fnc, snapshot: { state: "error", retry: vi.fn() } },
          { entry: CATALOG.googleNews, snapshot: { state: "disabled", retry: vi.fn() } },
        ],
      },
    ];
    render(<FuentesView />);
    expect(screen.getByText("1 de 2 fuentes funcionando")).toBeInTheDocument();
  });
});
