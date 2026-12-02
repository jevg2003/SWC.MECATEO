import { expect, test } from "@playwright/test";
import pg from "pg";
import { seedAdmin } from "./support";

/**
 * Creates a company skipping every question, then removes it. The dev server must run without an AI key
 * (E2E_NO_AI_KEY=1), so the questions are the built-in ones, and its identity must be a platform operator.
 */
const DB_URL = process.env.E2E_DATABASE_URL;
const ADMIN = process.env.DEV_ACCESS_EMAIL ?? "e2e-admin@example.co";
const NAME = `Trilladora E2E ${Date.now()}`;

test.skip(!DB_URL || !process.env.E2E_NO_AI_KEY, "Set E2E_DATABASE_URL and E2E_NO_AI_KEY (dev server without an AI key)");

const pool = new pg.Pool({ connectionString: DB_URL });
test.beforeAll(() => seedAdmin(pool, ADMIN));
// The extra company would make every other spec land on "Elija una empresa".
test.afterAll(async () => {
  const { rows } = await pool.query<{ id: string }>("select id from company where name = $1", [NAME]);
  for (const { id } of rows) {
    const { rows: tables } = await pool.query<{ table_name: string }>("select table_name from information_schema.columns where table_schema = 'public' and column_name = 'company_id'");
    // Two passes: a table another one references is deleted on the second.
    for (let pass = 0; pass < 2; pass++) for (const t of tables) await pool.query(`delete from "${t.table_name}" where company_id = $1`, [id]).catch(() => undefined);
    await pool.query("delete from company where id = $1", [id]);
  }
  await pool.end();
});

test("creates a company with the built-in questions", async ({ page }) => {
  await page.goto("/onboarding?nueva=1");
  await page.getByLabel("Nombre de la empresa").fill(NAME);
  await page.getByRole("button", { name: "Continuar" }).click();

  const confirm = page.getByRole("heading", { name: "Confirme su empresa" });
  const skip = page.getByRole("button", { name: "Saltar" });
  for (let question = 0; question < 20; question++) {
    await expect(skip.or(confirm)).toBeVisible();
    if (await confirm.isVisible()) break;
    const prompt = await page.getByRole("heading", { level: 2 }).first().innerText();
    await skip.click();
    await expect(page.getByRole("heading", { level: 2, name: prompt })).toBeHidden();
  }
  await expect(confirm).toBeVisible();
  await page.getByRole("button", { name: "Crear empresa" }).click();

  await expect(page).toHaveURL(/\/mercado/);
  const { rows } = await pool.query("select 1 from company c join company_member m on m.company_id = c.id where c.name = $1 and m.role = 'ADMIN'", [NAME]);
  expect(rows).toHaveLength(1);
});
