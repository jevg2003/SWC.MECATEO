import { describe, expect, it } from "vitest";
import { APP_NAME, BRAND_HREF, CONFIG_ITEM, HOME_HREF, NAV, isNavActive, navFor, navTitle } from "./nav";

const labels = (items: readonly { label: string }[]) => items.map((item) => item.label);

describe("shell navigation", () => {
  it("has the main items in order, Mercado first", () => {
    expect(NAV.map((item) => [item.label, item.href])).toEqual([
      ["Mercado", "/mercado"],
      ["Historial", "/historial"],
      ["Operaciones", "/operaciones"],
      ["Precio máximo", "/precio"],
      ["Competencia", "/competencia"],
      ["Resumen", "/resumen"],
      ["Noticias", "/noticias"],
      ["Asistente", "/asistente"],
    ]);
  });

  it("puts Configuración apart, in the footer", () => {
    expect(CONFIG_ITEM).toMatchObject({ label: "Configuración", href: "/configuracion" });
    expect(NAV.some((item) => item.href === CONFIG_ITEM.href)).toBe(false);
  });

  it("shows Configuración and every main item to the Administrator", () => {
    const menu = navFor("ADMIN");
    expect(labels(menu.main)).toEqual(["Mercado", "Historial", "Operaciones", "Precio máximo", "Competencia", "Resumen", "Noticias", "Asistente"]);
    expect(labels(menu.footer)).toEqual(["Configuración"]);
  });

  it("hides Configuración and Costos from the User", () => {
    const menu = navFor("USER");
    const all = labels([...menu.main, ...menu.footer]);
    expect(all).toEqual(["Mercado", "Historial", "Operaciones", "Precio máximo", "Competencia", "Resumen", "Noticias", "Asistente"]);
    expect(all).not.toContain("Configuración");
    expect(all).not.toContain("Costos");
  });

  it("marks an item active on its path only", () => {
    expect(isNavActive("/mercado", "/mercado")).toBe(true);
    expect(isNavActive("/", "/mercado")).toBe(false);
  });

  it("links the brand to /mercado and Inicio to the landing", () => {
    expect(BRAND_HREF).toBe("/mercado");
    expect(HOME_HREF).toBe("/");
  });

  it("derives the page title from the pathname", () => {
    expect(navTitle("/mercado")).toBe("Mercado");
    expect(navTitle("/configuracion")).toBe("Configuración");
    expect(navTitle("/unknown")).toBe(APP_NAME);
  });
});
