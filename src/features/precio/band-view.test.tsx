// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

const fetchBand = vi.fn();
vi.mock("./api", () => ({
  fetchBandOptions: async () => ({ coffeeTypes: [{ code: "pergamino_seco", name: "Café pergamino seco" }], publishedFr: [94] }),
  fetchBand: (input: unknown) => fetchBand(input),
}));

import { BandView } from "./band-view";

const view = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <BandView />
    </QueryClientProvider>,
  );

describe("BandView", () => {
  afterEach(cleanup);

  it("shows the band and the light for the person's price, without asking for contract or date", async () => {
    fetchBand.mockImplementation(async (input: { price?: string }) => ({
      date: "2026-11-30",
      status: "OK",
      band: { lowCopCarga: 1_900_000, highCopCarga: 1_950_000, lowCopKg: 15_200, highCopKg: 15_600 },
      light: input.price ? "YELLOW" : null,
    }));
    view();
    expect(await screen.findByText("Hasta aprox. $1.900.000 – $1.950.000 por carga")).toBeInTheDocument();
    expect(screen.getByText(/≈ \$15\.200 – \$15\.600 por kg/)).toBeInTheDocument();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Precio que piensa pagar (opcional)"), "1880000");
    await user.click(screen.getByRole("button", { name: "Consultar" }));
    expect(await screen.findByText(/^Amarillo/)).toBeInTheDocument();
    expect(fetchBand).toHaveBeenLastCalledWith({ coffeeType: "pergamino_seco", fr: 94, price: "1880000" });
    expect(screen.queryByLabelText(/contrato|fecha/i)).not.toBeInTheDocument();
  });

  it("keeps a refused price on screen and asks only with a number", async () => {
    fetchBand.mockResolvedValue({ date: "2026-11-30", status: "PENDING_SETUP", band: null, light: null });
    view();
    const price = await screen.findByLabelText("Precio que piensa pagar (opcional)");
    const user = userEvent.setup();
    await user.type(price, "-1.880.000e");
    expect(price).toHaveValue("-1.880.000e");
    await user.click(screen.getByRole("button", { name: "Consultar" }));
    expect(fetchBand).not.toHaveBeenCalledWith(expect.objectContaining({ price: expect.anything() }));
    await user.clear(price);
    await user.type(price, "1.880.000");
    await user.click(screen.getByRole("button", { name: "Consultar" }));
    expect(fetchBand).toHaveBeenLastCalledWith({ coffeeType: "pergamino_seco", fr: 94, price: "1880000" });
  });

  it("says 'Pendiente de configuración' with no figure", async () => {
    fetchBand.mockResolvedValue({ date: "2026-11-30", status: "PENDING_SETUP", band: null, light: null });
    view();
    expect(await screen.findByText("Pendiente de configuración")).toBeInTheDocument();
    expect(screen.queryByText(/\$/)).not.toBeInTheDocument();
  });
});
