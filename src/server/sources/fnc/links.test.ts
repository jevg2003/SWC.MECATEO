import { describe, expect, it } from "vitest";
import { findLink } from "./links";

const page = `
  <a href="https://federaciondecafeteros.org/wp-content/uploads/2026/03/precio_cafe.pdf">Precio</a>
  <a href='/wp-content/uploads/2026/09/Precios-area-y-produccion-de-cafe-Noviembre-2026-1.xlsx'>Descargar</a>
  <a href="https://evil.example/wp-content/uploads/Precios-area-y-produccion.xlsx">otro sitio</a>
  <a href="http://federaciondecafeteros.org/x/precio_cafe.pdf">sin https</a>`;

describe("findLink", () => {
  it("finds the daily sheet", () => {
    expect(findLink(page, /precio_cafe[^"']*\.pdf$/i)).toBe("https://federaciondecafeteros.org/wp-content/uploads/2026/03/precio_cafe.pdf");
  });

  it("resolves a relative link against the FNC page", () => {
    expect(findLink(page, /Precios-area-y-produccion[^"']*\.xlsx$/i)).toBe("https://federaciondecafeteros.org/wp-content/uploads/2026/09/Precios-area-y-produccion-de-cafe-Noviembre-2026-1.xlsx");
  });

  it("ignores links to another host or without https, and a page without the file", () => {
    expect(findLink(`<a href="https://evil.example/Precios-area-y-produccion.xlsx">x</a>`, /Precios-area-y-produccion/)).toBeNull();
    expect(findLink(`<a href="http://federaciondecafeteros.org/precio_cafe.pdf">x</a>`, /precio_cafe/)).toBeNull();
    expect(findLink("<p>nada</p>", /precio_cafe/)).toBeNull();
  });
});
