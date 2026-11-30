// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SettingsSnapshot } from "@/contracts/settings";
import { SettingsForms } from "./parametros";

const snapshot: SettingsSnapshot = {
  values: {
    "market.sources": { mode: "manual", writtenAuthorization: null, variationWarningPct: 5 },
    "pricing.band": { stepCopCarga: 50_000, publishedFr: [94], snapshotTime: "17:00" },
    "alerts.thresholds": { defaultHorizonDays: 30, neutralZoneLow: 0.4, neutralZoneHigh: 0.6 },
    "yield.base": { baseFr: "94" },
  },
  history: [],
};

describe("SettingsForms", () => {
  afterEach(cleanup);

  it("blocks pdf_auto without authorization with the schema message", async () => {
    const persist = vi.fn(async () => {});
    render(<SettingsForms snapshot={snapshot} persist={persist} />);
    await userEvent.click(screen.getByRole("radio", { name: "Automática desde el PDF" }));
    await userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(screen.getByText("La captura automática exige la autorización escrita de la FNC")).toBeInTheDocument();
    expect(persist).not.toHaveBeenCalled();
  });

  it("saves only the changed form and clears the bar once the server answers", async () => {
    const persist = vi.fn(async () => {});
    render(<SettingsForms snapshot={snapshot} persist={persist} />);
    const input = within(screen.getByRole("form", { name: "Factor base" })).getByLabelText("FR base");
    await userEvent.clear(input);
    await userEvent.type(input, "92,8");
    await userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(persist).toHaveBeenCalledExactlyOnceWith({ key: "yield.base", value: { baseFr: "92.8" } });
    await waitFor(() => expect(screen.queryByRole("region", { name: "Cambios sin guardar" })).not.toBeInTheDocument());
  });

  it("keeps the pending changes and shows the message when the server rejects", async () => {
    render(<SettingsForms snapshot={snapshot} persist={async () => Promise.reject(new Error("Sin permiso"))} />);
    await userEvent.type(screen.getByLabelText("Paso de la banda (COP por carga)"), "0");
    await userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Sin permiso");
    expect(screen.getByRole("region", { name: "Cambios sin guardar" })).toBeInTheDocument();
  });
});
