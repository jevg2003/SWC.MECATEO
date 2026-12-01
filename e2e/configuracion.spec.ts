import { expect, test, type Page } from "@playwright/test";
import pg from "pg";
import { seedAdmin } from "./support";

/** The tab is for ADMINs, so it needs the throwaway database the dev server also uses. */
const DB_URL = process.env.E2E_DATABASE_URL;
const ADMIN = process.env.DEV_ACCESS_EMAIL ?? "e2e-admin@example.co";

test.skip(!DB_URL, "Set E2E_DATABASE_URL (throwaway database shared with the dev server) to run the settings E2E");

const pool = new pg.Pool({ connectionString: DB_URL });
test.afterAll(() => pool.end());
test.beforeAll(() => seedAdmin(pool, ADMIN));

/** Fails when a click on the button would land on another element (overlay, scroll viewport, clipped bar). */
async function expectClickable(page: Page, name: string) {
  const button = page.getByRole("button", { name, exact: true });
  await button.scrollIntoViewIfNeeded();
  await button.click({ trial: true, timeout: 5_000 });
  const covered = await button.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const top = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return !(top && (el === top || el.contains(top)));
  });
  expect(covered, `"${name}" is covered by another element`).toBe(false);
}

test("Reglas: one save bar keeps thresholds and terms", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/configuracion?tab=reglas");

  // Watch threshold does not exceed the alert threshold (2), so the form is valid.
  const watch = page.getByRole("textbox", { name: "Variación diaria de la TRM para vigilar" });
  await watch.fill("2");
  const terms = page.locator("form", { hasText: "Términos para noticias" });
  const chips = terms.getByPlaceholder("Escriba un término").first();
  await chips.fill("término nuevo");
  await chips.press("Enter");

  await expectClickable(page, "Guardar cambios");
  await page.getByRole("button", { name: "Guardar cambios", exact: true }).click();
  await expect(page.getByText("Cambios guardados")).toBeVisible();
  await expect(page.getByRole("button", { name: "Guardar cambios" })).toHaveCount(0);

  await page.reload();
  await expect(watch).toHaveValue("2");
  await expect(terms.getByText("término nuevo")).toBeVisible();
  expect(errors).toEqual([]);
});
