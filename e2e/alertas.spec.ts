import { expect, test } from "@playwright/test";
import pg from "pg";
import { seedAdmin } from "./support";

/**
 * F6-2a against a seeded database. It wipes `alert`, so it only runs with E2E_DATABASE_URL pointing at
 * a migrated throwaway database that the dev server also uses (same command as e2e/mercado.spec.ts).
 */
const DB_URL = process.env.E2E_DATABASE_URL;
const ADMIN = process.env.DEV_ACCESS_EMAIL ?? "e2e-admin@example.co";

test.skip(!DB_URL, "Set E2E_DATABASE_URL (throwaway database shared with the dev server) to run the alerts E2E");

const pool = new pg.Pool({ connectionString: DB_URL });
test.afterAll(() => pool.end());

test.beforeAll(async () => {
  const companyId = await seedAdmin(pool, ADMIN);
  await pool.query("delete from alert");
  await pool.query(
    `insert into alert (company_id, value_date, horizon_days, "use", outcome, no_signal_reason, valid_until)
     select $1, current_date, h, 'STORAGE', 'NO_SIGNAL', 'NO_BACKTEST_APPROVED', current_date + 3 from unnest(array[30, 60]) as h`,
    [companyId],
  );
});

test("'Sin señal' with its reason; marking as seen lowers the counter for this user only", async ({ page }) => {
  await page.goto("/mercado");
  const zone = page.getByRole("region", { name: "Alertas" });
  const card = zone.getByRole("article", { name: "Alerta a 30 días" });
  await expect(card).toContainText("Sin señal");
  await expect(card).toContainText("Todavía no hay un backtest aprobado.");
  await expect(card).toContainText("estimación, no certeza");
  await expect(card.locator("svg")).toHaveCount(0);
  await expect(zone).toContainText("2 nuevas");

  await card.getByRole("button", { name: "Marcar como vista" }).click();
  await expect(zone).toContainText("1 nueva");
  const { rows } = await pool.query<{ user_email: string }>("select user_email from alert_seen");
  expect(rows.map((row) => row.user_email.toLowerCase())).toEqual([ADMIN.toLowerCase()]);
});
