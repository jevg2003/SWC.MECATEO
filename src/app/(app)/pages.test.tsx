// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let query = "";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/x",
  useSearchParams: () => new URLSearchParams(query),
}));

// Each view is replaced by a marker: these tests are about which tabs a page offers, not the views.
const { stub } = vi.hoisted(() => ({ stub: (name: string) => () => <p>vista {name}</p> }));
vi.mock("@/features/radar/radar-view", () => ({ RadarView: stub("radar") }));
vi.mock("@/features/avisos/avisos-view", () => ({ AvisosView: stub("avisos") }));
vi.mock("@/features/timeline/timeline-view", () => ({ TimelineView: stub("linea") }));
vi.mock("@/features/noticias/noticias-view", () => ({ NoticiasView: stub("noticias") }));
vi.mock("@/features/configuracion/reglas-tab", () => ({ ReglasTab: stub("reglas") }));
vi.mock("@/features/fuentes/fuentes-view", () => ({ FuentesView: stub("fuentes") }));
vi.mock("@/features/configuracion/usuarios/usuarios-tab", () => ({ UsuariosTab: stub("usuarios") }));
vi.mock("@/features/acerca/acerca-view", () => ({ AcercaView: stub("acerca") }));

import { ConfiguracionTabs as ConfiguracionPage } from "./configuracion/configuracion-tabs";
import NoticiasPage from "./noticias/page";
import ResumenPage from "./resumen/page";

const tabNames = () => screen.getAllByRole("tab").map((tab) => tab.textContent);

describe("pages with tabs", () => {
  beforeEach(() => {
    query = "";
  });
  afterEach(cleanup);

  it("Resumen: Radar, Avisos, Línea de tiempo", () => {
    render(<ResumenPage />);
    expect(tabNames()).toEqual(["Radar", "Avisos", "Línea de tiempo"]);
    expect(screen.getByText("vista radar")).toBeInTheDocument();
  });

  it("Noticias: a single section shows no tab bar, only its content", () => {
    render(<NoticiasPage />);
    expect(screen.queryAllByRole("tab")).toHaveLength(0);
    expect(screen.getByText("vista noticias")).toBeInTheDocument();
  });

  it("Configuración: Reglas y preferencias, Usuarios, Documentos, Fuentes, Acerca", () => {
    render(<ConfiguracionPage />);
    expect(tabNames()).toEqual(["Reglas y preferencias", "Usuarios", "Documentos", "Fuentes", "Acerca de"]);
  });

  it("opens the tab the URL asks for and falls back to the first one for a removed tab", () => {
    query = "tab=empresa";
    render(<ConfiguracionPage />);
    expect(screen.getByText("vista reglas")).toBeInTheDocument();
  });
});
