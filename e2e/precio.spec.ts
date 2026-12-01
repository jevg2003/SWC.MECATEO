import { expect, test } from "@playwright/test";
import pg from "pg";
import { seedAdmin } from "./support";

/**
 * F4-4. The dev identity is one email, so the USER case demotes its membership and restores it:
 * neither the network answers nor the HTML may carry figures off the grid or cost names.
 */
const DB_URL = process.env.E2E_DATABASE_URL;
const ADMIN = process.env.DEV_ACCESS_EMAIL ?? "e2e-admin@example.co";
const FORBIDDEN = /pmp|grossIncome|margin|margen|comisi|diferencial|trilla|contrato|costos?\b/i;

test.skip(!DB_URL, "Set E2E_DATABASE_URL (throwaway database shared with the dev server) to run the /precio E2E");
test.describe.configure({ mode: "serial" });

const pool = new pg.Pool({ connectionString: DB_URL });
const setRole = (role: "ADMIN" | "USER") => pool.query("update company_member set role = $1 where lower(email) = lower($2)", [role, ADMIN]);
test.beforeAll(() => seedAdmin(pool, ADMIN));
test.afterAll(async () => {
  await setRole("ADMIN");
  await pool.end();
});

test("ADMIN saves the cost structure", async ({ page }) => {
  await page.goto("/precio?tab=costos");
  const form = page.getByRole("form", { name: "Estructura de costos" });
  await form.getByLabel(/Comisiones/).fill("1");
  await form.getByLabel(/Margen mínimo/).fill("5");
  await form.getByRole("button", { name: "Guardar costos" }).click();
  await expect(form.getByRole("status")).toContainText("Costos guardados");
});

test("USER sees only the band", async ({ page }) => {
  await setRole("USER");
  const answers: string[] = [];
  page.on("response", async (response) => {
    if (response.url().includes("/api/pricing/")) answers.push(await response.text());
  });
  await page.goto("/precio");
  await page.getByLabel("Precio que piensa pagar (opcional)").fill("1880000");
  await page.getByRole("button", { name: "Consultar" }).click();
  const result = page.getByRole("region", { name: "Precio de referencia" });
  await expect(result).not.toBeEmpty();

  await expect.poll(() => answers.length).toBeGreaterThanOrEqual(2);
  for (const body of answers) {
    expect(body).not.toMatch(FORBIDDEN);
    const band = (JSON.parse(body) as { band?: { lowCopCarga: number; highCopCarga: number } | null }).band;
    if (band) expect([band.lowCopCarga % 50_000, band.highCopCarga % 50_000]).toEqual([0, 0]);
  }
  // Inline styles say "margin: 0px"; they are not figures.
  expect((await page.getByRole("main").innerHTML()).replace(/ style="[^"]*"/g, "")).not.toMatch(FORBIDDEN);
});
