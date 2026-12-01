import { expect, test } from "@playwright/test";
import pg from "pg";
import { seedAdmin } from "./support";

/** A purchase from the form to the table and its voiding, against the throwaway database. */
const DB_URL = process.env.E2E_DATABASE_URL;
const ADMIN = process.env.DEV_ACCESS_EMAIL ?? "e2e-admin@example.co";

test.skip(!DB_URL, "Set E2E_DATABASE_URL (throwaway database shared with the dev server) to run the operations E2E");

const pool = new pg.Pool({ connectionString: DB_URL });
test.afterAll(() => pool.end());
test.beforeAll(() => seedAdmin(pool, ADMIN));

test("registers a purchase and voids it with a reason", async ({ page }) => {
  const counterparty = `Finca E2E ${Date.now()}`;
  await page.goto("/operaciones");
  await page.getByRole("button", { name: "Nueva operación" }).click();

  const form = page.getByRole("form", { name: "Nueva operación" });
  await form.getByLabel("Tipo de café").click();
  await page.getByRole("option", { name: "Café pergamino seco" }).click();
  await form.getByLabel("Cantidad").fill("10");
  await form.getByLabel("Precio unitario").fill("1900000");
  await form.getByLabel("Contraparte").fill(counterparty);
  await form.getByRole("button", { name: "Guardar operación" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Operación guardada." })).toBeVisible();

  const row = page.getByRole("row").filter({ hasText: counterparty });
  await expect(row).toContainText("1.250 kg");
  await row.getByRole("button", { name: /Anular operación/ }).click();
  await page.getByLabel("Motivo de la anulación").fill("Prueba E2E");
  await page.getByRole("form", { name: /Anular operación/ }).getByRole("button", { name: "Confirmar anulación" }).click();
  await expect(row).toContainText("Anulada: Prueba E2E");
});
