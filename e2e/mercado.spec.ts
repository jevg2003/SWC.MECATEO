import { expect, test, type Page } from "@playwright/test";
import pg from "pg";
import { lastClosedBusinessDay, previousBusinessDay } from "../src/core/time/business-calendar";

/**
 * RF-01 / F1-8 against a seeded database. It wipes `quote` and `trm_rate`, so it only runs with
 * E2E_DATABASE_URL pointing at a throwaway database, and the dev server must use the same one:
 *   E2E_DATABASE_URL=postgres://cafe:cafe@localhost:5433/cafe_e2e DATABASE_URL=$E2E_DATABASE_URL \
 *   DEV_ACCESS_EMAIL=e2e-admin@example.co pnpm test:e2e e2e/mercado.spec.ts
 * FNC and KC are the seeded indicators: the TRM has an automatic capture that may write real rows.
 */
const DB_URL = process.env.E2E_DATABASE_URL;
const ADMIN = process.env.DEV_ACCESS_EMAIL ?? "e2e-admin@example.co";

test.describe.configure({ mode: "serial" });
test.skip(!DB_URL, "Set E2E_DATABASE_URL (throwaway database shared with the dev server) to run the /mercado E2E");

const pool = new pg.Pool({ connectionString: DB_URL });
test.afterAll(() => pool.end());

let expectedDay = "";
let previousDay = "";

test.beforeAll(async () => {
  const { rows } = await pool.query<{ date: string }>("select to_char(date, 'YYYY-MM-DD') as date from holiday");
  const holidays = new Set(rows.map((row) => row.date));
  expectedDay = lastClosedBusinessDay(new Date(), holidays);
  previousDay = previousBusinessDay(expectedDay, holidays);
  await pool.query(
    "insert into app_user (email, role) values ($1, 'ADMIN') on conflict (lower(email)) do update set role = 'ADMIN', active = true",
    [ADMIN],
  );
});

async function seed(quotes: { indicator: string; day: string; value: string; unit: string }[]) {
  await pool.query("delete from quote");
  for (const q of quotes) {
    await pool.query("insert into quote (indicator, value_date, value, unit, source, entered_by) values ($1, $2, $3, $4, 'manual', 'carga@example.co')", [q.indicator, q.day, q.value, q.unit]);
  }
}

const indicator = (page: Page, label: string | RegExp) => page.getByRole("region", { name: "Indicadores" }).getByRole("button", { name: label });

test("dato del día: value, unit, date, source and who loaded it, not stale", async ({ page }) => {
  await seed([
    { indicator: "FNC_FR94", day: expectedDay, value: "2130000", unit: "COP/carga" },
    { indicator: "KC_CLOSE", day: expectedDay, value: "380.5", unit: "USc/lb" },
  ]);
  await page.goto("/mercado");

  const fnc = indicator(page, /Precio interno FNC FR 94/);
  await expect(fnc).toContainText("2.130.000");
  await expect(fnc).toContainText("COP/carga");
  await expect(fnc).toContainText("Fuente: FNC (ingreso manual)");
  await expect(fnc).toContainText("Cargado por: carga@example.co");
  await expect(fnc).not.toContainText("Desactualizado");
  const kc = indicator(page, /Cierre contrato C/);
  await expect(kc).toContainText("380,5");
  await expect(kc).not.toContainText("Desactualizado");
  await expect(indicator(page, /TRM/)).toBeVisible();
  await expect(page.getByRole("region", { name: "Serie" })).toContainText("Precio interno FNC FR 94 (COP/carga)");
});

test("fuente caída: keeps the last value and marks it stale", async ({ page }) => {
  await seed([
    { indicator: "FNC_FR94", day: expectedDay, value: "2130000", unit: "COP/carga" },
    { indicator: "KC_CLOSE", day: previousDay, value: "375.25", unit: "USc/lb" },
  ]);
  await page.goto("/mercado");

  const kc = indicator(page, /Cierre contrato C/);
  await expect(kc).toContainText("375,25");
  await expect(kc).toContainText("Desactualizado");
  await expect(indicator(page, /Precio interno FNC FR 94/)).not.toContainText("Desactualizado");
});

test("sin dato: shows 'Sin dato', never 0", async ({ page }) => {
  await seed([{ indicator: "KC_CLOSE", day: expectedDay, value: "380.5", unit: "USc/lb" }]);
  await page.goto("/mercado");

  const fnc = indicator(page, /Precio interno FNC FR 94/);
  await expect(fnc).toContainText("Sin dato");
  await expect(fnc).not.toContainText(/\b0\b/);
});
