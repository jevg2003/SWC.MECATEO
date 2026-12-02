// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

const fetchBand = vi.fn();
vi.mock("@/features/precio/api", () => ({ fetchBand: (input: unknown) => fetchBand(input) }));

import { visualOf, VISUAL_TOOLS } from "./visuals";

afterEach(cleanup);
const ok = (data: unknown) => ({ status: "ok", data });
const show = (node: ReturnType<typeof visualOf>) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{node}</QueryClientProvider>);

const history = ok({
  indicator: "FNC_FR94",
  unit: "COP/carga",
  points: [
    { date: "2026-11-27", value: "2100000" },
    { date: "2026-11-28", value: null },
    { date: "2026-11-29", value: "2175000" },
  ],
});

describe("visualOf", () => {
  it("draws a chart from a price history, with the last value in view and a gap for a missing day", () => {
    show(visualOf("get_price_history", history));
    expect(screen.getByRole("img", { name: /Precio interno FNC FR 94: de 2\.100\.000 a 2\.175\.000/ })).toBeInTheDocument();
    expect(screen.getByText("2.175.000")).toBeInTheDocument();
  });

  it("shows the value of the day you point at", () => {
    show(visualOf("get_price_history", history));
    const svg = screen.getByRole("img");
    svg.getBoundingClientRect = () => ({ left: 0, width: 100, top: 0, height: 10, right: 100, bottom: 10, x: 0, y: 0, toJSON: () => ({}) });
    fireEvent.pointerMove(svg, { clientX: 0 });
    expect(screen.getByText("2.100.000")).toBeInTheDocument();
  });

  it("draws the TRM history that get_trm returns", () => {
    show(visualOf("get_trm", ok({ current: {}, history: { indicator: "TRM", unit: "COP/USD", points: [{ date: "2026-11-28", value: "3900" }, { date: "2026-11-29", value: "3912.4" }] } })));
    expect(screen.getByRole("img", { name: /TRM/ })).toBeInTheDocument();
  });

  it("shows the band and asks the real endpoint for the light of a price you try", async () => {
    fetchBand.mockResolvedValue({ date: "2026-12-01", status: "OK", band: null, light: "YELLOW" });
    const band = ok({ date: "2026-12-01", status: "OK", band: { lowCopCarga: 1_900_000, highCopCarga: 1_950_000, lowCopKg: 15_200, highCopKg: 15_600 }, light: null });
    show(visualOf("get_price_band", band, { coffeeType: "pergamino_seco", fr: 94 }));
    expect(screen.getByText("Hasta aprox. $1.900.000 – $1.950.000 por carga")).toBeInTheDocument();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/¿Y si pago\?/), "1.940.000");
    await user.click(screen.getByRole("button", { name: "Ver semáforo" }));
    await waitFor(() => expect(fetchBand).toHaveBeenCalledWith({ coffeeType: "pergamino_seco", fr: 94, price: "1940000" }));
    expect(await screen.findByText(/^Amarillo/)).toBeInTheDocument();
  });

  it("offers no price field when the band was asked without a coffee type and factor", () => {
    show(visualOf("get_price_band", ok({ date: "2026-12-01", status: "OK", band: { lowCopCarga: 1, highCopCarga: 2, lowCopKg: 1, highCopKg: 2 }, light: null })));
    expect(screen.queryByLabelText(/¿Y si pago\?/)).toBeNull();
  });

  it("shows the three prices of the day with unit, date, source and the stale mark", () => {
    show(
      visualOf(
        "get_market_snapshot",
        ok({ indicators: [{ id: "KC_CLOSE", label: "Cierre contrato C", unit: "USc/lb", value: "263.45", valueDate: "2026-12-01", source: "FNC", stale: true }] }),
      ),
    );
    expect(screen.getByText("Cierre contrato C")).toBeInTheDocument();
    expect(screen.getByText("USc/lb")).toBeInTheDocument();
    expect(screen.getByText("Desactualizado")).toBeInTheDocument();
  });

  it("lists the competition prices and folds a long list", async () => {
    const prices = Array.from({ length: 8 }, (_, i) => ({ date: `2026-12-0${(i % 5) + 1}`, point: `Ciudad ${i}`, price: "2070500", unit: "CARGA", stale: false }));
    show(visualOf("get_competition", ok({ coverage: { withData: 1, total: 1 }, competitors: [{ name: "Almacafé / FNC por ciudad", prices }] })));
    expect(screen.getAllByRole("row")).toHaveLength(1 + 6);
    await userEvent.setup().click(screen.getByRole("button", { name: "Ver los 8" }));
    expect(screen.getAllByRole("row")).toHaveLength(1 + 8);
  });

  it("draws nothing for an error, an empty result or a tool without a component", () => {
    expect(visualOf("get_price_history", { status: "empty", message: "x" })).toBeNull();
    expect(visualOf("get_price_history", ok({ indicator: "TRM", unit: "", points: [{ date: "2026-11-27", value: null }] }))).toBeNull();
    expect(visualOf("get_alerts", ok({}))).toBeNull();
    expect(VISUAL_TOOLS).toContain("get_competition");
  });
});
