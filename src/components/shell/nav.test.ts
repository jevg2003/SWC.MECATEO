import { describe, expect, it } from "vitest";
import { APP_NAME, BRAND_HREF, CONFIG_ITEM, HOME_HREF, NAV, NAV_GROUPS, isNavActive, navFor, navTitle } from "./nav";

const labels = (items: readonly { label: string }[]) => items.map((item) => item.label);

describe("shell navigation", () => {
  it("has five destinations in three groups, Precio máximo first", () => {
    expect(NAV_GROUPS.map((group) => [group.label, labels(group.items)])).toEqual([
      ["Decidir", ["Precio máximo", "Mercado"]],
      ["Registrar", ["Operaciones", "Competencia"]],
      ["Entorno", ["Avisos y noticias"]],
    ]);
    expect(NAV.map((item) => item.href)).toEqual(["/precio", "/mercado", "/operaciones", "/competencia", "/entorno"]);
  });

  it("puts Configuración apart, in the footer", () => {
    expect(CONFIG_ITEM).toMatchObject({ label: "Configuración", href: "/configuracion" });
    expect(NAV.some((item) => item.href === CONFIG_ITEM.href)).toBe(false);
  });

  it("shows Configuración and every group to the Administrator", () => {
    const menu = navFor("ADMIN");
    expect(menu.groups).toHaveLength(3);
    expect(labels(menu.footer)).toEqual(["Configuración"]);
  });

  it("hides Configuración from the User", () => {
    const menu = navFor("USER");
    const all = labels([...menu.groups.flatMap((group) => group.items), ...menu.footer]);
    expect(all).toEqual(["Precio máximo", "Mercado", "Operaciones", "Competencia", "Avisos y noticias"]);
    expect(all).not.toContain("Configuración");
  });

  it("marks an item active on its path only", () => {
    expect(isNavActive("/mercado", "/mercado")).toBe(true);
    expect(isNavActive("/", "/mercado")).toBe(false);
  });

  it("links the brand to /precio and Inicio to the landing", () => {
    expect(BRAND_HREF).toBe("/precio");
    expect(HOME_HREF).toBe("/");
  });

  it("derives the page title from the pathname", () => {
    expect(navTitle("/mercado")).toBe("Mercado");
    expect(navTitle("/entorno")).toBe("Avisos y noticias");
    expect(navTitle("/configuracion")).toBe("Configuración");
    expect(navTitle("/unknown")).toBe(APP_NAME);
  });
});
