// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OperacionesView } from "./operaciones-view";

const operation = {
  id: 7,
  date: "2026-11-03",
  operationType: "COMPRA",
  coffeeType: "pergamino_seco",
  quantity: "10",
  unit: "CARGA",
  kg: "1250",
  fr: "94",
  frSource: "base",
  yieldVersion: 1,
  unitPrice: "2000000",
  currency: "COP",
  priceUnit: "CARGA",
  counterparty: "Finca La Palma",
  saleType: null,
  kcUscLb: null,
  differentialUscLb: null,
  trm: null,
  cupScore: null,
  externalId: null,
  supportDocument: null,
  notes: null,
  createdBy: "ana@x.co",
  voidedAt: null,
  voidReason: null,
  canEdit: true,
};

const catalog = { coffeeTypes: [{ code: "pergamino_seco", name: "Café pergamino seco", active: true, enabled: true }], units: [], yieldTable: null };

function mount(routes: Record<string, () => Response>) {
  const calls: { url: string; init?: RequestInit }[] = [];
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return routes[url.split("?")[0]]();
  });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <OperacionesView />
    </QueryClientProvider>,
  );
  return calls;
}

const list = (items: object[]) => () => Response.json({ items, total: items.length, page: 1, pageSize: 50 });
const base = { "/api/catalog": () => Response.json(catalog) };

describe("Operaciones", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("lists the original unit and the kilograms, with actions only on what the person may change", async () => {
    mount({
      ...base,
      "/api/operations": list([operation, { ...operation, id: 8, counterparty: "Ajena", canEdit: false }]),
    });
    const own = (await screen.findByText("Finca La Palma")).closest("tr")!;
    expect(within(own).getByText("10 CARGA")).toBeInTheDocument();
    expect(within(own).getByText("1.250 kg")).toBeInTheDocument();
    expect(within(own).getByRole("button", { name: "Anular operación 7" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Anular operación 8" })).not.toBeInTheDocument();
  });

  it("asks for the reason before voiding and sends it", async () => {
    const calls = mount({ ...base, "/api/operations": list([operation]), "/api/operations/void": () => Response.json({ id: 7 }) });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Anular operación 7" }));
    await user.click(screen.getByRole("button", { name: "Confirmar anulación" }));
    expect(screen.getByText("Indique el motivo de la anulación")).toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: "Motivo de la anulación" }), "Duplicada");
    await user.click(screen.getByRole("button", { name: "Confirmar anulación" }));
    const sent = calls.find((c) => c.url === "/api/operations/void");
    expect(JSON.parse(String(sent?.init?.body))).toEqual({ id: 7, reason: "Duplicada" });
  });

  it("previews an import with row, column and reason, then shows the expiry message", async () => {
    mount({
      ...base,
      "/api/operations": list([]),
      "/api/operations/import/preview": () =>
        Response.json({
          batchId: "3b241101-e2bb-4255-8caf-4136c566a962",
          expiresAt: "2026-11-30T20:00:00.000Z",
          totals: { valid: 1, errors: 1, duplicates: 0, warnings: 0 },
          rows: [{ row: 3, status: "error", issues: [{ column: "cantidad", reason: "Es obligatorio" }], warnings: [] }],
          errorCsv: "motivo",
        }),
      "/api/operations/import/confirm": () =>
        Response.json({ code: "CONFLICT", message: "La vista previa venció; suba el archivo de nuevo" }, { status: 409 }),
    });
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Importar" }));
    await user.upload(screen.getByLabelText("Archivo .xlsx o .csv"), new File(["x"], "a.csv"));
    await user.click(screen.getByRole("button", { name: "Vista previa" }));
    const rejected = (await screen.findByText("Es obligatorio")).closest("tr")!;
    expect(rejected).toHaveTextContent("3");
    expect(rejected).toHaveTextContent("cantidad");
    expect(screen.getByRole("button", { name: "Descargar errores (CSV)" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Importar 1 filas válidas" }));
    expect(await screen.findByText("La vista previa venció; suba el archivo de nuevo")).toBeInTheDocument();
  });

  it("sends the edited operation with point-decimal strings", async () => {
    const calls = mount({ ...base, "/api/operations": list([operation]), "/api/operations/update": () => Response.json({ id: 7, warnings: [] }) });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Editar operación 7" }));
    const quantity = screen.getByLabelText("Cantidad");
    await user.clear(quantity);
    await user.type(quantity, "1e2,5-");
    expect(quantity).toHaveValue("1e2,5-");
    await user.click(screen.getByRole("button", { name: "Guardar operación" }));
    expect(calls.some((c) => c.init?.method && c.init.method !== "GET")).toBe(false);
    await user.clear(quantity);
    await user.type(quantity, "12,5");
    await user.click(screen.getByRole("button", { name: "Guardar operación" }));
    await waitFor(() => expect(calls.some((c) => c.init?.method && c.init.method !== "GET")).toBe(true));
    const sent = calls.find((c) => c.init?.method && c.init.method !== "GET");
    expect(JSON.parse(String(sent?.init?.body))).toMatchObject({ cantidad: "12.5", precio_unitario: "2000000" });
  });

  it("asks for a file before previewing an import", async () => {
    mount({ ...base, "/api/operations": list([]) });
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Importar" }));
    await user.click(screen.getByRole("button", { name: "Vista previa" }));
    expect(await screen.findByText("Adjunte un archivo .xlsx o .csv")).toBeInTheDocument();
  });

  it("shows the schema messages of the form without calling the server", async () => {
    const calls = mount({ ...base, "/api/operations": list([]) });
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Nueva operación" }));
    await user.click(screen.getByRole("button", { name: "Guardar operación" }));
    expect(await screen.findAllByText("Es obligatorio")).not.toHaveLength(0);
    expect(calls.filter((c) => c.init?.method === "POST")).toHaveLength(0);
  });
});
