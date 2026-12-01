// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CatalogoSection } from "./catalogo-section";

const catalog = {
  coffeeTypes: [],
  units: [],
  yieldTable: { version: 1, validFrom: "2026-11-30T00:00:00.000Z", editedBy: null, rows: [{ fr: 94, kgExcelso: "93.09", kgPasilla: "8.16" }] },
};

function mount() {
  const sent: { url: string; body: unknown }[] = [];
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if (init?.method === "GET") return Response.json(catalog);
    sent.push({ url, body: JSON.parse(String(init?.body)) });
    return Response.json(url.endsWith("yield-table") ? { version: 2 } : { code: "x" });
  });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <CatalogoSection />
    </QueryClientProvider>,
  );
  return sent;
}

describe("CatalogoSection", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("creates a unit with a point-decimal factor and a null coffee type", async () => {
    const sent = mount();
    const user = userEvent.setup();
    const form = await screen.findByRole("form", { name: "Agregar a Unidades" });
    await user.click(within(form).getByRole("button", { name: "Agregar" }));
    expect(await within(form).findByText("El nombre es obligatorio")).toBeInTheDocument();
    expect(sent).toHaveLength(0);

    await user.type(within(form).getByLabelText("Código"), "bulto");
    await user.type(within(form).getByLabelText("Nombre"), "Bulto");
    const factor = within(form).getByLabelText("Kilogramos por unidad");
    await user.type(factor, "6e2,5");
    await user.click(within(form).getByRole("button", { name: "Agregar" }));
    expect(sent).toHaveLength(0);
    await user.clear(factor);
    await user.type(factor, "62,5");
    await user.click(within(form).getByRole("button", { name: "Agregar" }));
    await vi.waitFor(() => expect(sent).toEqual([{ url: "/api/catalog/units", body: { code: "bulto", name: "Bulto", kgPerUnit: "62.5", onlyCoffeeType: null } }]));
  });

  it("saves a new yield table version and shows a row error under its field", async () => {
    const sent = mount();
    const user = userEvent.setup();
    const form = await screen.findByRole("form", { name: "Tabla de factor de rendimiento" });
    const excelso = within(form).getByLabelText("kg excelso por carga");
    await user.clear(excelso);
    await user.type(excelso, "90");
    await user.click(within(form).getByRole("button", { name: "Guardar versión nueva" }));
    expect(await within(form).findByText("Los kg de excelso deben ser 8750 / FR")).toBeInTheDocument();
    expect(sent).toHaveLength(0);

    await user.clear(excelso);
    await user.type(excelso, "93,09");
    await user.click(within(form).getByRole("button", { name: "Guardar versión nueva" }));
    await vi.waitFor(() => expect(sent).toEqual([{ url: "/api/catalog/yield-table", body: { rows: [{ fr: 94, kgExcelso: "93.09", kgPasilla: "8.16" }] } }]));
  });
});
