import { expect, test, type Page } from "@playwright/test";
import pg from "pg";
import { lastClosedBusinessDay } from "../src/core/time/business-calendar";
import { mockChat, seedAdmin } from "./support";

/**
 * R-32: every working screen on a 390x844 phone, with long data in it. Seeds a throwaway database the
 * dev server also uses; E2E_SHOTS=<dir> also saves one screenshot per screen.
 */
const DB_URL = process.env.E2E_DATABASE_URL;
const ADMIN = process.env.DEV_ACCESS_EMAIL ?? "e2e-admin@example.co";
const LONG_EMAIL = "comprador.principal.del.centro.de.acopio@cooperativa-de-caficultores.example.co";
const SECOND = "e2e-movil";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
test.skip(!DB_URL, "Set E2E_DATABASE_URL (throwaway database shared with the dev server) to run the mobile E2E");

const pool = new pg.Pool({ connectionString: DB_URL });

test.beforeAll(async ({ playwright }, testInfo) => {
  const companyId = await seedAdmin(pool, ADMIN);
  const { rows: holidays } = await pool.query<{ date: string }>("select to_char(date, 'YYYY-MM-DD') as date from holiday");
  const day = lastClosedBusinessDay(new Date(), new Set(holidays.map((h) => h.date)));
  await pool.query("delete from quote");
  for (const [indicator, value, unit] of [["FNC_FR94", "2130000", "COP/carga"], ["KC_CLOSE", "380.5", "USc/lb"], ["FNC_PASILLA", "12000", "COP/kg"]]) {
    await pool.query("insert into quote (indicator, value_date, value, unit, source, entered_by) values ($1, $2, $3, $4, 'manual', $5)", [indicator, day, value, unit, LONG_EMAIL]);
  }
  await pool.query("delete from alert");
  await pool.query(
    `insert into alert (company_id, value_date, horizon_days, "use", outcome, no_signal_reason, valid_until)
     select $1, current_date, h, 'STORAGE', 'NO_SIGNAL', 'NO_BACKTEST_APPROVED', current_date + 3 from unnest(array[30, 60]) as h`,
    [companyId],
  );
  await pool.query("insert into app_user (email) values ($1) on conflict do nothing", [LONG_EMAIL]);
  await pool.query("insert into company_member (company_id, email, role) values ($1, $2, 'USER') on conflict do nothing", [companyId, LONG_EMAIL]);
  const { rows } = await pool.query<{ id: string }>(
    "insert into company (slug, name, created_by) values ($1, 'Comercializadora de Cafés Especiales del Sur del Valle del Cauca', 'e2e') on conflict (slug) do update set name = excluded.name, archived_at = null returning id",
    [SECOND],
  );
  await pool.query("insert into company_member (company_id, email, role) select $1, email, 'ADMIN' from app_user where lower(email) = lower($2) on conflict do nothing", [rows[0]!.id, ADMIN]);

  // Through the API, so the rows have the shape the screens expect.
  const api = await playwright.request.newContext({
    baseURL: testInfo.project.use.baseURL,
    extraHTTPHeaders: { "sec-fetch-site": "same-origin", cookie: `swc-company=${companyId}` },
  });
  const post = async (path: string, data: object) => {
    const response = await api.post(path, { data });
    expect(response.ok(), `${path}: ${await response.text()}`).toBe(true);
    return response.json();
  };
  await post("/api/operations", {
    id_externo: `movil-${Date.now()}`,
    fecha: day,
    tipo_operacion: "COMPRA",
    tipo_cafe: "pergamino_seco",
    cantidad: "1250.5",
    unidad: "CARGA",
    precio_unitario: "1900000",
    moneda: "COP",
    unidad_precio: "CARGA",
    contraparte: "Asociación de Productores de Café de Alta Montaña de Sevilla",
  });
  const competition = await (await api.get("/api/competition")).json();
  const competitor = competition.competitors[0] ?? { id: (await post("/api/competition/competitors", { name: "Cooperativa de Caficultores del Norte", kind: "cooperativa" })).id };
  await post("/api/competition", {
    competitorId: competitor.id,
    date: day,
    point: "Punto de compra principal de Caicedonia",
    coffeeType: "pergamino_seco",
    price: "2050000",
    unit: "CARGA",
    sourceUrl: "https://example.com/precios/una/direccion/muy/larga/para/el/precio-del-dia",
    confidence: "publicado",
  });
  await api.dispose();
});

test.afterAll(async () => {
  // A second company would send every other spec to "Elija una empresa".
  await pool.query("delete from company_member where company_id in (select id from company where slug = $1)", [SECOND]);
  await pool.query("update company set archived_at = now() where slug = $1", [SECOND]);
  await pool.end();
});

/** Elements sticking out of the screen that no horizontal scroller of their own lets the person reach. */
const unreachable = (page: Page) =>
  page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const scrolls = (el: Element) => /(auto|scroll)/.test(getComputedStyle(el).overflowX) && el.scrollWidth > el.clientWidth;
    const found: string[] = [];
    for (const el of document.querySelectorAll("main button, main a[href], main input, main textarea, main select, main [role=tab], main h1, main h2, main p, main table")) {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 1 || rect.height <= 1 || el.closest("[aria-hidden=true], .sr-only")) continue;
      if (rect.left >= -1 && rect.right <= width + 1) continue;
      let reachable = false;
      for (let parent = el.parentElement; parent && parent.tagName !== "MAIN"; parent = parent.parentElement) {
        // The page columns are not meant to scroll sideways: only inner strips (tables, tabs) are.
        if (scrolls(parent) && parent.getBoundingClientRect().height < window.innerHeight * 0.9) reachable = true;
      }
      if (!reachable) found.push(`${el.tagName} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").slice(0, 40)}" ${Math.round(rect.left)}..${Math.round(rect.right)}`);
    }
    return found;
  });

async function check(page: Page, name: string) {
  await page.waitForLoadState("networkidle");
  const dir = process.env.E2E_SHOTS;
  if (dir) await page.screenshot({ path: `${dir}/${name}.png` });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, "horizontal page scroll").toBeLessThanOrEqual(0);
  expect(await unreachable(page), "content cut off").toEqual([]);
  // The page footer sits after the content, not on top of it.
  const spill = await page.evaluate(() => {
    const content = document.querySelector("main footer, footer.text-xs")?.previousElementSibling;
    return content ? content.scrollHeight - content.clientHeight : 0;
  });
  expect(spill, "content under the footer").toBeLessThanOrEqual(1);
}

/** The control can be brought on screen and tapped: nothing covers it. */
async function reach(page: Page, role: "button" | "tab", name: string | RegExp) {
  const control = page.getByRole(role, { name }).first();
  await control.scrollIntoViewIfNeeded();
  await control.click({ trial: true, timeout: 10_000 });
}

test.beforeEach(async ({ context, baseURL }) => {
  const { rows } = await pool.query<{ id: string }>("select id from company where slug = 'cafe-cali'");
  // The logo intro would cover the screenshots.
  await context.addInitScript(() => localStorage.setItem("swc:intro-last", String(Date.now())));
  await context.addCookies([{ name: "swc-company", value: rows[0]!.id, url: baseURL! }]);
});

test("/mercado with alerts", async ({ page }) => {
  await page.goto("/mercado");
  await expect(page.getByRole("article", { name: "Alerta a 30 días" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Indicadores" }).getByRole("button", { name: /Precio interno FNC/ })).toContainText("2.130.000");
  await check(page, "mercado");
  await reach(page, "button", "Marcar como vista");
});

test("/mercado?tab=historico", async ({ page }) => {
  await page.goto("/mercado?tab=historico");
  await expect(page.getByRole("button", { name: "Comparar por año" })).toBeVisible();
  await expect(page.getByText("Cargando historial")).toBeHidden();
  await check(page, "historial");
  await reach(page, "button", "Comparar por año");
});

test("/operaciones", async ({ page }) => {
  await page.goto("/operaciones");
  await expect(page.getByRole("table").first()).toContainText("Asociación de Productores");
  await check(page, "operaciones");
  await reach(page, "button", "Importar");
  await reach(page, "button", /Editar operación/);
  await reach(page, "button", /Anular operación/);
  await page.getByRole("button", { name: "Nueva operación" }).click();
  await check(page, "operaciones-form");
  await reach(page, "button", "Guardar operación");
});

test("/precio", async ({ page }) => {
  await page.goto("/precio?tab=costos");
  await expect(page.getByRole("button", { name: "Guardar costos" })).toBeAttached();
  await check(page, "precio-costos");
  await reach(page, "button", "Guardar costos");
  await page.goto("/precio?tab=contratos");
  await expect(page.getByRole("button", { name: "Calcular ejemplo" })).toBeAttached();
  await check(page, "precio-contratos");
  await reach(page, "button", "Calcular ejemplo");
});

test("panel del asistente", async ({ page }) => {
  await mockChat(page, Array.from({ length: 40 }, (_, i) => `Línea ${i + 1} de una respuesta larga.`).join("\n\n"));
  await page.goto("/mercado");
  await page.getByRole("button", { name: "Asistente" }).click();
  await page.getByLabel("Mensaje para el asistente").fill("hola");
  await page.getByRole("button", { name: "Enviar mensaje" }).click();
  await expect(page.getByText("Línea 40 de una respuesta larga.")).toBeVisible();
  await check(page, "asistente");
  // A long answer scrolls inside the conversation: the message box stays on screen.
  await expect(page.getByLabel("Mensaje para el asistente")).toBeInViewport({ ratio: 1 });
  await page.getByLabel("Mensaje para el asistente").fill("otra");
  await reach(page, "button", "Enviar mensaje");
});

test("/competencia", async ({ page }) => {
  await page.goto("/competencia");
  await expect(page.getByRole("list", { name: "Competidores" })).toBeVisible();
  await check(page, "competencia");
  await reach(page, "button", /^(Desactivar|Activar) /);
  await reach(page, "button", "Guardar precio");
});

test("/configuracion, users tab", async ({ page }) => {
  await page.goto("/configuracion?tab=usuarios");
  await expect(page.getByRole("list", { name: "Usuarios" })).toContainText(LONG_EMAIL);
  await check(page, "usuarios");
  await reach(page, "button", "Invitar");
  await reach(page, "button", `Desactivar ${LONG_EMAIL}`);
});

test("/empresas", async ({ page }) => {
  await page.goto("/empresas");
  await expect(page.getByRole("list", { name: "Empresas" })).toBeVisible();
  await check(page, "empresas");
  await reach(page, "button", /^Abrir Comercializadora de Cafés/);
  await reach(page, "button", "Crear nueva empresa");
});
