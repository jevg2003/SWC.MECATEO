// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const notify = vi.hoisted(() => ({ ok: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: notify.ok, error: vi.fn() } }));

import { NEWS_SETTINGS, deriveNewsGroupDefinitions, hasContextTerms } from "@/core/news/settings";
import { DEFAULT_THRESHOLDS } from "@/core/rules/thresholds";
import { resetStores } from "@/features/entorno/test-utils";
import { usePreferencesStore } from "@/stores/preferences.store";
import { PreferenciasView } from "./preferencias-view";

describe("PreferenciasView", () => {
  beforeEach(() => resetStores());
  afterEach(cleanup);

  it("shows the active thresholds and the rule text built from them", () => {
    render(<PreferenciasView />);

    expect(screen.getByLabelText(/Variación diaria de la TRM para vigilar/)).toHaveValue("1");
    expect(screen.getByLabelText(/Variación diaria de la TRM para vigilar/)).toHaveAttribute("aria-required", "true");
    expect(screen.getByText(/Variación diaria de la TRM de 1% o más/)).toBeInTheDocument();
  });

  it("validates, saves, and the rule text follows the new values", async () => {
    const user = userEvent.setup();
    render(<PreferenciasView />);

    const watch = screen.getByLabelText(/Variación diaria de la TRM para vigilar/);
    await user.clear(watch);
    await user.type(watch, "0");
    await user.click(await screen.findByRole("button", { name: "Guardar cambios" }));

    expect(screen.getByText("El valor debe ser mayor que cero.")).toBeInTheDocument();
    expect(usePreferencesStore.getState().thresholds.trmDailyMovePct).toBe(DEFAULT_THRESHOLDS.trmDailyMovePct);

    await user.clear(watch);
    await user.type(watch, "1,5");
    await user.click(await screen.findByRole("button", { name: "Guardar cambios" }));

    expect(usePreferencesStore.getState().thresholds.trmDailyMovePct).toBe(1.5);
    expect(screen.getByText(/Variación diaria de la TRM de 1.5% o más/)).toBeInTheDocument();
    expect(notify.ok).toHaveBeenCalledWith("Cambios guardados", expect.anything());
    expect(screen.queryByRole("button", { name: "Guardar cambios" })).not.toBeInTheDocument();
  });

  it("shows the save and discard actions only while there are changes", async () => {
    const user = userEvent.setup();
    render(<PreferenciasView />);
    expect(screen.queryByRole("button", { name: "Guardar cambios" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Guardar cambios" })).not.toBeInTheDocument();
    const watch = screen.getByLabelText(/Variación diaria de la TRM para vigilar/);
    await user.type(watch, "5");
    await user.click(await screen.findByRole("button", { name: "Descartar" }));
    expect(watch).toHaveValue("1");
    expect(screen.queryByRole("button", { name: "Guardar cambios" })).not.toBeInTheDocument();
  });

  it("shows every threshold problem at once, under its field, and saves nothing", async () => {
    const user = userEvent.setup();
    render(<PreferenciasView />);

    await user.clear(screen.getByLabelText(/Variación diaria de la TRM para vigilar/));
    await user.clear(screen.getByLabelText(/Variación diaria de la TRM para alertar/));
    await user.type(screen.getByLabelText(/Variación diaria de la TRM para alertar/), "60");
    await user.click(await screen.findByRole("button", { name: "Guardar cambios" }));

    expect(await screen.findByText("Escriba un número.")).toBeInTheDocument();
    expect(screen.getByText("El valor no puede pasar de 50.")).toBeInTheDocument();
    expect(screen.getByLabelText(/Variación diaria de la TRM para vigilar/)).toHaveAttribute("aria-invalid", "true");
    expect(usePreferencesStore.getState().thresholds).toEqual(DEFAULT_THRESHOLDS);
  });

  it("refuses a term longer than the settings limits", async () => {
    const user = userEvent.setup();
    render(<PreferenciasView />);
    const input = within(screen.getByRole("group", { name: "Mercado internacional" })).getByLabelText("Mercado internacional");
    const tooLong = "x".repeat(121);
    await user.click(input);
    await user.paste(tooLong);
    await user.keyboard("{Enter}");
    expect(screen.queryByRole("button", { name: `Quitar ${tooLong}`, hidden: true })).not.toBeInTheDocument();
  });

  it("restores the defaults", async () => {
    const user = userEvent.setup();
    usePreferencesStore.getState().setThreshold("trmDailyMovePct", 1.8);
    render(<PreferenciasView />);

    await user.click(screen.getByRole("button", { name: "Restablecer valores por defecto" }));

    expect(usePreferencesStore.getState().thresholds).toEqual(DEFAULT_THRESHOLDS);
    expect(screen.getByLabelText(/Variación diaria de la TRM para vigilar/)).toHaveValue("1");
  });

  it("edits a news term group", async () => {
    const user = userEvent.setup();
    render(<PreferenciasView />);

    const group = within(screen.getByRole("group", { name: "Mercado internacional" }));
    for (const term of usePreferencesStore.getState().newsTermGroups.market) {
      await user.click(group.getByRole("button", { name: `Quitar ${term}` }));
    }
    await user.type(group.getByLabelText("Mercado internacional"), "hierro{Enter}acero{Enter}");
    await user.click(await screen.findByRole("button", { name: "Guardar cambios" }));

    expect(usePreferencesStore.getState().newsTermGroups.market).toEqual(["hierro", "acero"]);
  });

  it("edits the context and excluded words of a group", async () => {
    const user = userEvent.setup();
    render(<PreferenciasView />);

    const { coffee, market } = usePreferencesStore.getState().newsContext;
    const companyGroup = within(screen.getByRole("group", { name: "Café en Colombia" }));
    const marketGroup = within(screen.getByRole("group", { name: "Mercado internacional" }));
    const contextList = within(companyGroup.getByRole("toolbar", { name: "Agregados en Palabras de contexto (Café en Colombia)" }));
    for (const word of coffee.requireAny) await user.click(contextList.getByRole("button", { name: `Quitar ${word}` }));
    const excludeList = within(marketGroup.getByRole("toolbar", { name: "Agregados en Palabras a excluir (Mercado internacional)" }));
    for (const word of market.excludeAny) await user.click(excludeList.getByRole("button", { name: `Quitar ${word}` }));
    await user.type(companyGroup.getByLabelText("Palabras de contexto (Café en Colombia)"), "Itagüí{Enter}");
    await user.type(marketGroup.getByLabelText("Palabras a excluir (Mercado internacional)"), "fútbol{Enter}");
    await user.click(await screen.findByRole("button", { name: "Guardar cambios" }));

    expect(usePreferencesStore.getState().newsContext.coffee.requireAny).toEqual(["Itagüí"]);
    expect(usePreferencesStore.getState().newsContext.market.excludeAny).toEqual(["fútbol"]);
  });

  it("has one save bar for thresholds and terms, and saves both at once with one notice", async () => {
    const user = userEvent.setup();
    notify.ok.mockClear();
    render(<PreferenciasView />);

    const watch = screen.getByLabelText(/Variación diaria de la TRM para vigilar/);
    await user.clear(watch);
    await user.type(watch, "1,5");
    await user.type(within(screen.getByRole("group", { name: "Mercado internacional" })).getByLabelText("Mercado internacional"), "hierro{Enter}");

    expect(await screen.findAllByRole("button", { name: "Guardar cambios" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Descartar" })).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    expect(usePreferencesStore.getState().thresholds.trmDailyMovePct).toBe(1.5);
    expect(usePreferencesStore.getState().newsTermGroups.market).toContain("hierro");
    expect(notify.ok).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "Guardar cambios" })).not.toBeInTheDocument();
  });

  it("saves nothing when one part is invalid, and discard reverts both parts", async () => {
    const user = userEvent.setup();
    render(<PreferenciasView />);

    const watch = screen.getByLabelText(/Variación diaria de la TRM para vigilar/);
    await user.clear(watch);
    await user.type(watch, "0");
    await user.type(within(screen.getByRole("group", { name: "Mercado internacional" })).getByLabelText("Mercado internacional"), "hierro{Enter}");
    await user.click(await screen.findByRole("button", { name: "Guardar cambios" }));

    expect(screen.getByText("El valor debe ser mayor que cero.")).toBeInTheDocument();
    expect(usePreferencesStore.getState().newsTermGroups.market).not.toContain("hierro");

    await user.click(screen.getByRole("button", { name: "Descartar" }));
    expect(watch).toHaveValue("1");
    expect(screen.queryByRole("button", { name: "Quitar hierro" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Guardar cambios" })).not.toBeInTheDocument();
  });

  it("offers excluded words for every group and context words where the group needs them", () => {
    render(<PreferenciasView />);
    for (const group of deriveNewsGroupDefinitions(NEWS_SETTINGS)) {
      const fieldset = within(screen.getByRole("group", { name: group.label }));
      if (hasContextTerms(group)) expect(fieldset.getByLabelText(`Palabras de contexto (${group.label})`)).toBeInTheDocument();
      else expect(fieldset.queryByLabelText(`Palabras de contexto (${group.label})`)).not.toBeInTheDocument();
      expect(fieldset.getByLabelText(`Palabras a excluir (${group.label})`)).toBeInTheDocument();
    }
  });

});
