// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AlertView } from "@/contracts/alerts";

const fetchAlerts = vi.fn();
const postAlertSeen = vi.fn();
vi.mock("./api", () => ({ fetchAlerts: () => fetchAlerts(), postAlertSeen: (id: string) => postAlertSeen(id) }));

import { AlertsZone } from "./alerts-zone";

const alert: AlertView = { id: "11111111-1111-4111-8111-111111111111", valueDate: "2026-12-07", horizonDays: 30, use: "STORAGE", outcome: "NO_SIGNAL", noSignalReason: "STALE_DATA", statement: null, backtestText: "Backtest: histórico insuficiente: 3 días.", costNote: "Sin costo de guardar configurado.", validUntil: "2026-12-09", seen: false };

const renderZone = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AlertsZone />
    </QueryClientProvider>,
  );

describe("AlertsZone", () => {
  afterEach(cleanup);

  it("shows 'Sin señal' with the reason, no arrow, and lowers the counter when marked as seen", async () => {
    fetchAlerts.mockResolvedValueOnce({ current: [alert], history: [], newCount: 1 }).mockResolvedValue({ current: [{ ...alert, seen: true }], history: [], newCount: 0 });
    postAlertSeen.mockResolvedValue({ seen: true });
    renderZone();

    const card = await screen.findByRole("article", { name: "Alerta a 30 días" });
    expect(card).toHaveTextContent("Sin señal");
    expect(card).toHaveTextContent("El precio FNC está desactualizado.");
    expect(card).toHaveTextContent("estimación, no certeza");
    expect(card.querySelector("svg")).toBeNull();
    expect(screen.getByText("1 nueva")).toBeInTheDocument();

    await userEvent.setup().click(within(card).getByRole("button", { name: "Marcar como vista" }));
    expect(postAlertSeen).toHaveBeenCalledWith(alert.id);
    await waitFor(() => expect(screen.queryByText("1 nueva")).not.toBeInTheDocument());
  });

  it("names the signal and shows what it is based on", async () => {
    const statement = "Históricamente, en 7 de cada 10 casos parecidos el precio no subió a 30 días.";
    fetchAlerts.mockReset().mockResolvedValue({ current: [{ ...alert, outcome: "SELL", noSignalReason: null, statement }], history: [], newCount: 1 });
    renderZone();
    const card = await screen.findByRole("article", { name: "Alerta a 30 días" });
    expect(card).toHaveTextContent("Vender");
    expect(card).toHaveTextContent(statement);
    expect(card).toHaveTextContent("histórico insuficiente: 3 días");
    expect(card).not.toHaveTextContent("Sin señal");
  });

  it("says 'Sin alertas vigentes' and keeps the expired ones in the history", async () => {
    fetchAlerts.mockReset().mockResolvedValue({ current: [], history: [alert], newCount: 0 });
    renderZone();
    expect(await screen.findByText("Sin alertas vigentes")).toBeInTheDocument();
    expect(screen.getByText("Historial de vencidas (1)")).toBeInTheDocument();
  });
});
