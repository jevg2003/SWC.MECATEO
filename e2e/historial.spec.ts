import { expect, test } from "@playwright/test";
import pg from "pg";

/**
 * F5-1a against a seeded database. It wipes `quote`, so it only runs with E2E_DATABASE_URL pointing at
 * a migrated throwaway database that the dev server also uses; run it apart from e2e/mercado.spec.ts.
 */
const DB_URL = process.env.E2E_DATABASE_URL;
const ADMIN = process.env.DEV_ACCESS_EMAIL ?? "e2e-admin@example.co";

test.skip(!DB_URL, "Set E2E_DATABASE_URL (throwaway database shared with the dev server) to run the /historial E2E");

const pool = new pg.Pool({ connectionString: DB_URL });
test.afterAll(() => pool.end());

test.beforeAll(async () => {
  await pool.query(
    "insert into app_user (email, role) values ($1, 'ADMIN') on conflict (lower(email)) do update set role = 'ADMIN', active = true",
    [ADMIN],
  );
  await pool.query("delete from quote");
  // One value about two weeks ago and one a year before it: the days around them are gaps.
  await pool.query(
    `insert into quote (indicator, value_date, value, unit, source)
     select 'FNC_FR94', d, 2000000, 'COP/carga', 'manual' from unnest(array[current_date - 14, current_date - 379]) as d`,
  );
});

test("gap shown as 'sin dato', monthly average, and one series per year", async ({ page }) => {
  await page.goto("/historial");
  await expect(page.getByText(/^sin dato:/)).toBeVisible();
  await expect(page.getByRole("table", { name: /Promedio mensual/ })).toContainText("2.000.000");

  await page.getByRole("button", { name: "Comparar por año" }).click();
  await expect(page.getByText(/Mismo periodo del año: \d{4}, \d{4}/)).toBeVisible();
});
