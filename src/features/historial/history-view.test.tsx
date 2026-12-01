// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { History } from "@/contracts/history";

const fetchHistory = vi.fn();
vi.mock("./api", () => ({ fetchHistory: (input: unknown) => fetchHistory(input) }));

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
    const row = within(screen.getByRole("table")).getByRole("row", { name: /2026-12/ });
    expect(row).toHaveTextContent("150");

    await userEvent.setup().click(screen.getByRole("button", { name: /1 noticia/, expanded: false }));
    expect(screen.getByRole("link", { name: "Sube el café" })).toHaveAttribute("href", "https://www.portafolio.co/a");
    await userEvent.setup().click(screen.getByRole("button", { name: "Comparar por año" }));
    await vi.waitFor(() => expect(fetchHistory).toHaveBeenLastCalledWith(expect.objectContaining({ view: "year", indicator: "FNC_FR94" })));
  });
});
