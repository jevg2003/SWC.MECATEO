import { describe, expect, it } from "vitest";
import { LEGACY_REDIRECTS, legacyDestination } from "./legacy-redirects";

describe("legacy redirects", () => {
  it.each([
    ["/senales", "/entorno?tab=avisos"],
    ["/linea-de-tiempo", "/entorno?tab=linea-de-tiempo"],
    ["/resumen", "/entorno"],
    ["/noticias", "/entorno?tab=noticias"],
    ["/historial", "/mercado?tab=historico"],
    ["/asistente", "/mercado"],
    ["/seguimiento", "/configuracion?tab=reglas"],
    ["/preferencias", "/configuracion?tab=reglas"],
    ["/fuentes", "/configuracion?tab=fuentes"],
    ["/acerca", "/configuracion?tab=acerca"],
  ])("sends %s to %s", (source, destination) => {
    expect(legacyDestination(source)).toBe(destination);
  });

  it("does not redirect /home nor /alertas, which the plan turns into its own page", () => {
    expect(legacyDestination("/home")).toBeUndefined();
    expect(legacyDestination("/alertas")).toBeUndefined();
  });

  it("keeps the routes that still exist out of the map", () => {
    for (const path of ["/mercado", "/entorno", "/precio", "/configuracion"]) {
      expect(legacyDestination(path)).toBeUndefined();
    }
  });

  it("is permanent and has one entry per old route, none of them chained through another", () => {
    expect(LEGACY_REDIRECTS).toHaveLength(10);
    expect(new Set(LEGACY_REDIRECTS.map((redirect) => redirect.source)).size).toBe(10);
    expect(LEGACY_REDIRECTS.every((redirect) => redirect.permanent)).toBe(true);
  });
});

describe("next.config", () => {
  it("serves the legacy map as permanent redirects", async () => {
    const { default: nextConfig } = await import("../../next.config");
    const redirects = await nextConfig.redirects?.();
    expect(redirects).toEqual(LEGACY_REDIRECTS.map((item) => ({ source: item.source, destination: item.destination, permanent: true })));
  });
});
