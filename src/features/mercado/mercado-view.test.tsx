// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MarketSnapshot } from "@/contracts/shared/market";

const fetchMarket = vi.fn();
const postDailyQuotes = vi.fn();
vi.mock("./api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./api")>()),
  fetchMarket: () => fetchMarket(),
  postDailyQuotes: (values: unknown) => postDailyQuotes(values),
}));

import { ApiError } from "./api";
import { formatDay } from "./format";
import { MercadoView } from "./mercado-view";

const snapshot = (overrides: Partial<MarketSnapshot> = {}): MarketSnapshot => ({
  asOf: "2026-12-08T00:00:00.000Z",
  canLoadDailyPrice: false,
  indicators: [
    { id: "TRM", label: "TRM", unit: "COP/USD", value: null, valueDate: null, validTo: null, source: "Superintendencia Financiera (datos.gov.co)", sourceUrl: "https://www.datos.gov.co/resource/32sa-8pi3", enteredBy: null, stale: true },
    { id: "FNC_FR94", label: "Precio interno FNC FR 94", unit: "COP/carga", value: "2130000", valueDate: "2026-12-07", validTo: null, source: "FNC (ingreso manual)", sourceUrl: "https://federaciondecafeteros.org/", enteredBy: "carga@x.co", stale: false },
    { id: "KC_CLOSE", label: "Cierre contrato C publicado por la FNC", unit: "USc/lb", value: "380.5", valueDate: "2026-12-03", validTo: null, source: "FNC (ingreso manual)", sourceUrl: "https://federaciondecafeteros.org/", enteredBy: "carga@x.co", stale: true },
  ],
  series: { TRM: [], FNC_FR94: [{ date: "2026-12-07", value: "2130000" }], KC_CLOSE: [{ date: "2026-12-03", value: "380.5" }] },
  ...overrides,
});

const renderView = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MercadoView />
    </QueryClientProvider>,
  );

const indicator = (strip: HTMLElement, label: string) => within(strip).getByText(label).closest("button") as HTMLElement;

describe("MercadoView", () => {
  beforeEach(() => {
    fetchMarket.mockReset();
    postDailyQuotes.mockReset();
  });
  afterEach(cleanup);

  it("shows value, unit, date, source and who loaded it; stale and 'Sin dato' (never 0)", async () => {
    fetchMarket.mockResolvedValue(snapshot());
    renderView();
    const strip = await screen.findByRole("region", { name: "Indicadores" });

    const fnc = indicator(strip, "Precio interno FNC FR 94");
    expect(fnc).toHaveTextContent("2.130.000");
    expect(fnc).toHaveTextContent("COP/carga");
    expect(fnc).toHaveTextContent(formatDay("2026-12-07"));
    expect(fnc).toHaveTextContent("FNC (ingreso manual)");
    expect(fnc).toHaveTextContent("Cargado por: carga@x.co");
    expect(fnc).not.toHaveTextContent("Desactualizado");

    const kc = indicator(strip, "Cierre contrato C publicado por la FNC");
    expect(kc).toHaveTextContent("380,5");
    expect(kc).toHaveTextContent("Desactualizado");

    const trm = indicator(strip, "TRM");
    expect(trm).toHaveTextContent("Sin dato");
    expect(trm).not.toHaveTextContent(/\b0\b/);
    const serie = screen.getByRole("region", { name: "Serie" });
    expect(serie).toHaveTextContent("Precio interno FNC FR 94 (COP/carga)");
    expect(within(serie).getByRole("link", { name: "FNC (ingreso manual)" })).toHaveAttribute("href", "https://federaciondecafeteros.org/");
    expect(screen.queryByRole("form", { name: "Cargar precio diario FNC" })).not.toBeInTheDocument();
  });

  it("shows 'Pendiente de alta' and no data for an unregistered email", async () => {
    fetchMarket.mockRejectedValue(new ApiError(403, "PENDING_REGISTRATION", "Pendiente de alta"));
    renderView();
    expect(await screen.findByText("Pendiente de alta")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Indicadores" })).not.toBeInTheDocument();
  });

  it("asks to confirm the warnings before saving the daily price", async () => {
    fetchMarket.mockResolvedValue(snapshot({ canLoadDailyPrice: true }));
    postDailyQuotes
      .mockResolvedValueOnce({ status: "NEEDS_CONFIRMATION", warnings: [{ kind: "VARIATION", message: "Precio interno FNC FR 94: varía 6,5 % frente al último dato" }] })
      .mockResolvedValueOnce({ status: "SAVED", valueDate: "2026-11-30", versions: [] });
    renderView();
    const form = await screen.findByRole("form", { name: "Cargar precio diario FNC" });
    const user = userEvent.setup();
    await user.clear(within(form).getByLabelText("Fecha valor"));
    await user.type(within(form).getByLabelText("Fecha valor"), "2026-11-30");
    await user.type(within(form).getByLabelText("Precio interno FNC FR 94"), "2130000");
    await user.type(within(form).getByLabelText("Cierre contrato C"), "380.5");
    await user.type(within(form).getByLabelText("Precio de la pasilla"), "9000");
    await user.click(within(form).getByRole("button", { name: "Guardar" }));

    expect(await within(form).findByText(/varía 6,5 %/)).toBeInTheDocument();
    expect(postDailyQuotes).toHaveBeenLastCalledWith(expect.objectContaining({ fncFr94: "2130000", confirm: false }));
    await user.click(within(form).getByRole("button", { name: "Confirmar y guardar" }));
    expect(await within(form).findByText("Precios del 2026-11-30 guardados.")).toBeInTheDocument();
    expect(postDailyQuotes).toHaveBeenLastCalledWith(expect.objectContaining({ confirm: true }));
  });

  it("shows field errors without calling the server", async () => {
    fetchMarket.mockResolvedValue(snapshot({ canLoadDailyPrice: true }));
    renderView();
    const form = await screen.findByRole("form", { name: "Cargar precio diario FNC" });
    await userEvent.setup().click(within(form).getByRole("button", { name: "Guardar" }));
    expect(within(form).getAllByText("Debe ser un número positivo, con punto decimal")).toHaveLength(3);
    expect(postDailyQuotes).not.toHaveBeenCalled();
  });
});
