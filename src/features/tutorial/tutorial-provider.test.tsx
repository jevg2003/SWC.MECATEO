// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";

const push = vi.fn();
let pathname = "/mercado";
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => pathname }));

interface Config {
  steps: { element?: string; popover: { title: string } }[];
  doneBtnText: string;
  animate: boolean;
  onDoneClick: (el: unknown, step: unknown, opts: { driver: { destroy(): void } }) => void;
}
const created: { config: Config; destroy: Mock<() => void> }[] = [];
vi.mock("driver.js", () => ({
  driver: (config: Config) => {
    const destroy = vi.fn<() => void>();
    created.push({ config, destroy });
    return { drive: vi.fn(), destroy, isActive: () => true };
  },
}));
vi.mock("driver.js/dist/driver.css", () => ({}));

import { HelpMenu } from "./help-menu";
import { readTourState } from "./tour-state";
import { TutorialProvider, useTutorial } from "./tutorial-provider";
import { WelcomeCard } from "./welcome-card";

function Starter({ id }: { id: Parameters<ReturnType<typeof useTutorial>["startTour"]>[0] }) {
  const { startTour, running } = useTutorial();
  return (
    <>
      <button type="button" onClick={() => startTour(id)}>
        iniciar
      </button>
      <span>{running ? "en curso" : "parado"}</span>
    </>
  );
}

const mount = (ui: React.ReactNode, isAdmin = true) =>
  render(
    <TutorialProvider isAdmin={isAdmin} companyId="c1">
      {ui}
    </TutorialProvider>,
  );

beforeEach(() => {
  created.length = 0;
  push.mockClear();
  pathname = "/mercado";
  window.localStorage.clear();
  window.history.replaceState(null, "", "/mercado");
  Object.defineProperty(window, "matchMedia", { configurable: true, value: () => ({ matches: false }) });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("TutorialProvider", () => {
  it("loads Driver.js only when a tutorial starts, in Spanish, and remembers it was started", async () => {
    mount(<Starter id="mercado" />);
    expect(created).toHaveLength(0);
    await userEvent.setup().click(screen.getByRole("button", { name: "iniciar" }));
    await waitFor(() => expect(created).toHaveLength(1));
    const { config } = created[0]!;
    expect(config.steps[0]!.element).toBe('[data-tour="mercado.precios"]');
    expect(config.steps[0]!.popover.title).toBe("Los tres precios de hoy");
    expect(config.doneBtnText).toBe("Listo");
    expect(readTourState("c1")).toEqual({ seen: ["mercado"], welcomeDone: true });
  });

  it("turns animation off when the person prefers less motion", async () => {
    Object.defineProperty(window, "matchMedia", { configurable: true, value: () => ({ matches: true }) });
    mount(<Starter id="mercado" />);
    await userEvent.setup().click(screen.getByRole("button", { name: "iniciar" }));
    await waitFor(() => expect(created).toHaveLength(1));
    expect(created[0]!.config.animate).toBe(false);
  });

  it("the full tour goes to the next screen when one is done", async () => {
    mount(<Starter id="completo" />);
    await userEvent.setup().click(screen.getByRole("button", { name: "iniciar" }));
    await waitFor(() => expect(created).toHaveLength(1));
    expect(created[0]!.config.doneBtnText).toBe("Siguiente pantalla");
    await act(async () => created[0]!.config.onDoneClick(null, null, { driver: { destroy: created[0]!.destroy } }));
    expect(created[0]!.destroy).toHaveBeenCalled();
    await waitFor(() => expect(created).toHaveLength(2));
  });

  it("a User's full tour never reaches Configuración", async () => {
    mount(<Starter id="completo" />, false);
    await userEvent.setup().click(screen.getByRole("button", { name: "iniciar" }));
    await waitFor(() => expect(created).toHaveLength(1));
    let index = 0;
    while (created[index]!.config.doneBtnText === "Siguiente pantalla") {
      const current = created[index]!;
      await act(async () => current.config.onDoneClick(null, null, { driver: { destroy: current.destroy } }));
      await waitFor(() => expect(created.length).toBeGreaterThan(index + 1));
      index += 1;
    }
    expect(push).not.toHaveBeenCalledWith("/configuracion");
  });

  it("opens a tutorial from ?tutorial= once and cleans the address", async () => {
    window.history.replaceState(null, "", "/mercado?tutorial=mercado");
    mount(<span>hola</span>);
    await waitFor(() => expect(created).toHaveLength(1));
    expect(window.location.search).toBe("");
  });

  it("ignores an unknown ?tutorial= and a screen the person may not see", () => {
    window.history.replaceState(null, "", "/mercado?tutorial=inventado");
    mount(<span>hola</span>, false);
    cleanup();
    window.history.replaceState(null, "", "/mercado?tutorial=configuracion");
    mount(<span>hola</span>, false);
    expect(created).toHaveLength(0);
  });
});

describe("HelpMenu", () => {
  it("repeats the tutorial of this screen, the full tour or any screen at any time", async () => {
    mount(<HelpMenu isAdmin />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Ayuda" }));
    await user.click(await screen.findByRole("menuitem", { name: "Tutorial de Mercado" }));
    await waitFor(() => expect(created).toHaveLength(1));
    await user.click(screen.getByRole("button", { name: "Ayuda" }));
    expect(await screen.findByRole("menuitem", { name: "Recorrido completo" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Configuración" })).toBeInTheDocument();
  });

  it("does not list Configuración for a User and disables the screen tutorial where there is none", async () => {
    pathname = "/empresas";
    mount(<HelpMenu isAdmin={false} />, false);
    await userEvent.setup().click(screen.getByRole("button", { name: "Ayuda" }));
    expect(screen.queryByRole("menuitem", { name: "Configuración" })).toBeNull();
    expect(await screen.findByRole("menuitem", { name: "Tutorial" })).toHaveAttribute("aria-disabled", "true");
  });
});

describe("WelcomeCard", () => {
  it("is offered once; Ahora no is final", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    mount(<WelcomeCard companyId="c1" />);
    await act(async () => void vi.advanceTimersByTime(1300));
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.click(await screen.findByRole("button", { name: "Ahora no" }));
    expect(readTourState("c1").welcomeDone).toBe(true);
    cleanup();
    mount(<WelcomeCard companyId="c1" />);
    await act(async () => void vi.advanceTimersByTime(1300));
    expect(screen.queryByText("Le mostramos cómo leer esta pantalla.")).toBeNull();
  });

  it("starts the tutorial of the screen and does not come back", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    mount(<WelcomeCard companyId="c1" />);
    await act(async () => void vi.advanceTimersByTime(1300));
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.click(await screen.findByRole("button", { name: "Ver tutorial" }));
    await waitFor(() => expect(created).toHaveLength(1));
    expect(screen.queryByText("Le mostramos cómo leer esta pantalla.")).toBeNull();
  });
});
