// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { resetStores } from "@/features/entorno/test-utils";
import { useHydrationStore } from "@/stores/hydration.store";
import { useWatchlistStore } from "@/stores/watchlist.store";
import { SeguimientoSettings } from "./seguimiento-settings";

describe("SeguimientoSettings", () => {
  beforeEach(() => resetStores());
  afterEach(cleanup);

  it("lists the TRM as followed", () => {
    render(<SeguimientoSettings />);
    expect(screen.getByRole("button", { name: "Dejar de seguir TRM (dólar)" })).toHaveAttribute("aria-pressed", "true");
  });

  it("toggles an indicator", async () => {
    const user = userEvent.setup();
    render(<SeguimientoSettings />);

    await user.click(screen.getByRole("button", { name: "Dejar de seguir TRM (dólar)" }));
    expect(useWatchlistStore.getState().indicators).not.toContain("trm");
    await user.click(screen.getByRole("button", { name: "Seguir TRM (dólar)" }));
    expect(useWatchlistStore.getState().indicators).toContain("trm");
  });

  it("says honestly which indicators produce signals today", () => {
    render(<SeguimientoSettings />);
    expect(screen.getByText(/Hoy solo la TRM genera avisos/)).toBeInTheDocument();
  });

  it("shows a skeleton until the stores are hydrated", () => {
    resetStores({ hydrated: false });
    render(<SeguimientoSettings />);

    expect(screen.getByRole("status", { name: "Cargando lo que sigue" })).toBeInTheDocument();
    expect(useHydrationStore.getState().hasHydrated).toBe(false);
  });
});
