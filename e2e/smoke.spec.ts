import { expect, test, type Page } from "@playwright/test";

/** Thirty days of TRM, newest first, in the shape datos.gov.co answers. */
function trmRows() {
  const day = 24 * 60 * 60 * 1000;
  const start = Date.UTC(2026, 9, 19);
  return Array.from({ length: 30 }, (_, i) => {
    const from = new Date(start - i * day).toISOString().slice(0, 10);
    return { valor: String(3900 + (i % 7) * 4.5), unidad: "COP", vigenciadesde: `${from}T00:00:00.000`, vigenciahasta: `${from}T00:00:00.000` };
  });
}

const json = (body: string) => ({ status: 200, contentType: "application/json", body });

/** Replaces every external data source with a small fixture so the suite does not depend on the network. */
async function mockSources(page: Page) {
  await page.route("**/datos.gov.co/resource/**", (route) => {
    const url = route.request().url();
    if (url.includes("32sa-8pi3")) return route.fulfill(json(JSON.stringify(trmRows())));
    return route.fulfill(json("[]"));
  });
  const fetchedAt = "2026-10-19T12:00:00.000Z";
  await page.route("**/api/news**", (route) =>
    route.fulfill(
      json(
        JSON.stringify({
          items: [{ id: "n1", title: "Café: cosecha estable", url: "https://example.com/n1", outlet: "Portafolio", publishedAt: fetchedAt, via: "rss", feedId: "portafolio-economia" }],
          feeds: [{ id: "portafolio-economia", outlet: "Portafolio", status: "ok", count: 1 }],
          fetchedAt,
        }),
      ),
    ),
  );
}

// Each page and every tab it offers. /mercado has its own spec (it needs a seeded database).
const ROUTES = [
  "/entorno", "/entorno?tab=avisos", "/entorno?tab=noticias", "/entorno?tab=linea-de-tiempo",
  "/configuracion", "/configuracion?tab=reglas", "/configuracion?tab=fuentes", "/configuracion?tab=acerca",
];

// Routes of the old navigation and the tab that replaced each one.
const LEGACY: [string, RegExp][] = [
  ["/senales", /\/entorno\?tab=avisos$/],
  ["/resumen", /\/entorno$/],
  ["/noticias", /\/entorno\?tab=noticias$/],
  ["/historial", /\/mercado\?tab=historico$/],
  ["/asistente", /\/mercado$/],
  ["/preferencias", /\/configuracion\?tab=reglas$/],
];

const isThirdPartyAbort = (text: string) => /ERR_ABORTED|net::ERR_|Failed to load resource/i.test(text);

test.describe("Smoke", () => {
  for (const route of ROUTES) {
    test(`${route} renders its heading and the disclaimer without page errors`, async ({ page }, testInfo) => {
      const pageErrors: string[] = [];
      const consoleErrors: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));
      page.on("console", (message) => {
        if (message.type() === "error" && !isThirdPartyAbort(message.text())) consoleErrors.push(message.text());
      });
      await mockSources(page);

      await page.goto(route);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      await expect(page.getByText(/herramienta independiente/i).first()).toBeVisible();
      // Let late client fetches settle so their errors are collected before asserting.
      await page.waitForLoadState("networkidle");

      await testInfo.attach("console-errors.txt", { body: consoleErrors.join("\n---\n") || "(none)", contentType: "text/plain" });
      expect(pageErrors, "uncaught page errors").toEqual([]);
    });
  }
});

test.describe("Legacy routes", () => {
  for (const [route, destination] of LEGACY) {
    test(`${route} redirects to its tab`, async ({ page }) => {
      await mockSources(page);
      await page.goto(route);
      await expect(page).toHaveURL(destination);
    });
  }
});

// Every layout keeps the page still on a desktop: only the columns scroll.
const PAGE_ROUTES = ["/entorno", "/entorno?tab=avisos", "/entorno?tab=noticias", "/configuracion"];

test.describe("Desktop layout (1280px)", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  for (const route of PAGE_ROUTES) {
    test(`${route} does not scroll the page`, async ({ page }) => {
      await mockSources(page);
      await page.goto(route);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      await page.waitForLoadState("networkidle");
      const { scrollHeight, clientHeight } = await page.evaluate(() => ({
        scrollHeight: document.documentElement.scrollHeight,
        clientHeight: document.documentElement.clientHeight,
      }));
      expect(scrollHeight).toBeLessThanOrEqual(clientHeight + 1);
    });
  }
});

test.describe("Mobile layout (360px)", () => {
  test.use({ viewport: { width: 360, height: 800 } });

  for (const route of PAGE_ROUTES) {
    test(`${route} has no horizontal page scroll`, async ({ page }) => {
      await mockSources(page);
      await page.goto(route);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      await page.waitForLoadState("networkidle");
      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    });
  }
});
