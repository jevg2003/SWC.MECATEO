// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_COST_STRUCTURE } from "@/core/pricing/default-cost-structure";

const postPreview = vi.fn();
const postCosts = vi.fn();
vi.mock("./admin-api", () => ({
  postPreview: (contract: unknown) => postPreview(contract),
  postContract: vi.fn(),
  postCosts: (costs: unknown) => postCosts(costs),
}));
vi.mock("./api", () => ({ fetchBandOptions: async () => ({ coffeeTypes: [], publishedFr: [94] }) }));

import { ContractForm } from "./contract-form";
import { CostsForm } from "./costs-form";

const mount = (node: ReactNode) => render(<QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>);

describe("administrator price forms", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("shows each contract problem under its field and previews with point-decimal strings", async () => {
    postPreview.mockResolvedValue({ valueDate: "2026-11-30", rows: [] });
    mount(<ContractForm contracts={[]} companyCosts={DEFAULT_COST_STRUCTURE} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Calcular ejemplo" }));
    expect(await screen.findByText("El nombre es obligatorio")).toBeInTheDocument();
    expect(screen.getByLabelText("Diferencial (USc/lb)")).toHaveAttribute("aria-invalid", "true");
    expect(postPreview).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("Nombre"), "Excelso");
    await user.type(screen.getByLabelText("Diferencial (USc/lb)"), "-12,5");
    await user.click(screen.getByRole("button", { name: "Calcular ejemplo" }));
    await vi.waitFor(() => expect(postPreview).toHaveBeenCalled());
    expect(postPreview.mock.calls[0]![0]).toMatchObject({ name: "Excelso", formula: { differential: "-12.5" }, pasillaOwnPriceCopKg: null });
  });

  it("previews a contract with its counterparty and its own costs; a blank certification is left out", async () => {
    postPreview.mockResolvedValue({ valueDate: "2026-11-30", rows: [] });
    mount(<ContractForm contracts={[]} companyCosts={DEFAULT_COST_STRUCTURE} />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Nombre"), "Excelso");
    await user.type(screen.getByLabelText(/Cliente o contraparte/), "Aliado");
    await user.type(screen.getByLabelText("Diferencial (USc/lb)"), "26");
    await user.click(screen.getByRole("checkbox", { name: "Costos y margen propios de este contrato" }));
    await user.type(screen.getByLabelText("Margen mínimo del contrato (% del ingreso bruto)"), "4");
    await user.click(screen.getByRole("button", { name: "Calcular ejemplo" }));
    await vi.waitFor(() => expect(postPreview).toHaveBeenCalledTimes(1));
    const first = postPreview.mock.calls[0]![0];
    expect(first).toMatchObject({ counterparty: "Aliado", costs: { marginPct: "4" } });
    expect(first.costs.concepts).toEqual(DEFAULT_COST_STRUCTURE.concepts);

    await user.type(screen.getByLabelText(/^Certificaciones del contrato/), "3");
    await user.click(screen.getByRole("button", { name: "Calcular ejemplo" }));
    await vi.waitFor(() => expect(postPreview).toHaveBeenCalledTimes(2));
    expect(postPreview.mock.calls[1]![0].costs.concepts.at(-1)).toMatchObject({ concept: "CERTIFICATION", cost: { mode: "FIXED", value: "3" } });
  });

  it("asks for the live result by itself once the contract is valid, without pressing the button", async () => {
    postPreview.mockResolvedValue({ valueDate: "2026-11-30", rows: [] });
    mount(<ContractForm contracts={[]} companyCosts={DEFAULT_COST_STRUCTURE} />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Nombre"), "Excelso");
    expect(postPreview).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText("Diferencial (USc/lb)"), "26");
    await vi.waitFor(() => expect(postPreview).toHaveBeenCalled(), { timeout: 2000 });
    expect(postPreview.mock.calls.at(-1)![0]).toMatchObject({ name: "Excelso", formula: { differential: "26" } });
  });

  it("saves the costs as point-decimal strings and puts a range error under the margin", async () => {
    postCosts.mockResolvedValue({ version: 1 });
    mount(<CostsForm costs={{ version: 0, value: DEFAULT_COST_STRUCTURE }} />);
    const user = userEvent.setup();
    const margin = screen.getByLabelText("Margen mínimo (% del ingreso bruto)");
    await user.type(margin, "101");
    await user.click(screen.getByRole("button", { name: "Guardar costos" }));
    expect(await screen.findByText("El porcentaje va de 0 a 100")).toBeInTheDocument();
    expect(margin).toHaveAttribute("aria-invalid", "true");
    expect(postCosts).not.toHaveBeenCalled();

    await user.clear(margin);
    await user.type(margin, "-7,5");
    await user.click(screen.getByRole("button", { name: "Guardar costos" }));
    expect(margin).toHaveValue("-7,5");
    expect(postCosts).not.toHaveBeenCalled();
    await user.clear(margin);
    await user.type(margin, "7,5");
    await user.click(screen.getByRole("button", { name: "Guardar costos" }));
    await vi.waitFor(() => expect(postCosts).toHaveBeenCalled());
    expect(postCosts.mock.calls[0]![0]).toMatchObject({ marginPct: "7.5" });
  });
});
