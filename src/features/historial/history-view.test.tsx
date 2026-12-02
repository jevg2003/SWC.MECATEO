// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { History } from "@/contracts/history";

const fetchHistory = vi.fn();
vi.mock("./api", () => ({ fetchHistory: (input: unknown) => fetchHistory(input) }));

vi.mock("./seasonality-api", () => ({
  fetchSeasonality: async () => ({
    indicator: "FNC_FR94",
    unit: "COP/carga",
    minYears: 3,
    months: Array.from({ length: 12 }, (_, i) => ({ month: i + 1, years: i === 0 ? 3 : 1, days: 3, average: i === 0 ? 500 : null, changeYears: 0, changePct: null })),
    seasons: [{ calendar: "CO_A", season: "mitaca", monthStart: 3, monthEnd: 6, regions: "Caldas", source: "Agronegocios, 25-mar-2021", sourceUrl: "https://www.agronegocios.co/a", toValidate: true }],
  }),
}));

import { HistoryView } from "./history-view";

const history: History = {
  indicator: "FNC_FR94",
  unit: "COP/carga",
  news: [{ date: "2026-12-04", title: "Sube el café", outlet: "Portafolio", url: "https://www.portafolio.co/a" }],
  series: [
    {
      year: 2026,
      points: [
        { date: "2026-12-01", value: "100", filled: false },
        { date: "2026-12-02", value: null, filled: false },
        { date: "2026-12-03", value: "900", filled: true },
        { date: "2026-12-04", value: "200", filled: false },
      ],
    },
  ],
};

describe("HistoryView", () => {
  afterEach(cleanup);

  it("says 'sin dato' for the gap, averages without filled rows and asks for the year view", async () => {
    fetchHistory.mockResolvedValue(history);
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <HistoryView />
      </QueryClientProvider>,
    );

    expect(await screen.findByText(/^sin dato: 2/)).toBeInTheDocument();
    const row = within(screen.getByRole("table", { name: /Promedio mensual/ })).getByRole("row", { name: /2026-12/ });
    expect(row).toHaveTextContent("150");

    const season = await screen.findByRole("table", { name: /Estacionalidad/ });
    expect(within(season).getByRole("row", { name: /enero/ })).toHaveTextContent("500 (N=3)");
    expect(within(season).getByRole("row", { name: /febrero/ })).toHaveTextContent("muestra insuficiente (N=1)");
    expect(screen.getByRole("link", { name: "Agronegocios, 25-mar-2021" })).toBeInTheDocument();
    expect(screen.getByText(/mitaca: marzo a junio \(a validar\)/)).toBeInTheDocument();

    await userEvent.setup().click(screen.getByRole("button", { name: /1 noticia/, expanded: false }));
    expect(screen.getByRole("link", { name: "Sube el café" })).toHaveAttribute("href", "https://www.portafolio.co/a");
    await userEvent.setup().click(screen.getByRole("button", { name: "Comparar por año" }));
    await vi.waitFor(() => expect(fetchHistory).toHaveBeenLastCalledWith(expect.objectContaining({ view: "year", indicator: "FNC_FR94" })));
  });
});

describe("HistoryView in the seasonality tab", () => {
  afterEach(cleanup);

  it("offers only the indicator: the view, the calendar and the period do not change that table", () => {
    fetchHistory.mockResolvedValue(history);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <HistoryView part="seasonality" />
      </QueryClientProvider>,
    );
    expect(screen.getByRole("group", { name: "Indicador" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Vista" })).toBeNull();
    expect(screen.queryByRole("group", { name: "Calendario de cosecha" })).toBeNull();
    expect(screen.queryByText("Periodo")).toBeNull();
  });
});
