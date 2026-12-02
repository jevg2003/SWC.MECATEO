import { expect, test } from "@playwright/test";
import pg from "pg";
import { mockChat, seedAdmin } from "./support";

/**
 * The assistant panel with `/api/chat` mocked. It needs a member of a company, so it only runs with
 * E2E_DATABASE_URL pointing at a migrated throwaway database the dev server also uses.
 */
const DB_URL = process.env.E2E_DATABASE_URL;
const ADMIN = process.env.DEV_ACCESS_EMAIL ?? "e2e-admin@example.co";

test.skip(!DB_URL, "Set E2E_DATABASE_URL (throwaway database shared with the dev server) to run the assistant E2E");

const pool = new pg.Pool({ connectionString: DB_URL });
test.afterAll(() => pool.end());
test.beforeAll(() => seedAdmin(pool, ADMIN));

const QUESTION = "¿Cómo se movió la TRM este mes?";
const ANSWER = "La TRM cerró en 3163,76 COP por USD.";

test("streams the answer, sends no company and keeps the chat in the history", async ({ page }) => {
  const bodies = await mockChat(page, ANSWER);
  await page.goto("/mercado");
  await page.getByRole("button", { name: "Asistente" }).click();

  await page.getByRole("button", { name: QUESTION }).click();
  const log = page.getByRole("log", { name: "Conversación con el asistente" });
  await expect(log.getByText(ANSWER)).toBeVisible();
  expect(bodies[0]).toMatchObject({ mode: "sheet", webSearch: false, scope: { documents: true } });
  expect(bodies[0]).not.toHaveProperty("company");

  await page.reload();
  await page.getByRole("button", { name: "Asistente" }).click();
  await expect(log.getByText(ANSWER)).toBeVisible();
});

test("without an AI key it says it is not configured", async ({ page }) => {
  // Calls the real /api/chat: only with a server that has no key, so no provider is ever reached.
  test.skip(!process.env.E2E_NO_AI_KEY, "Set E2E_NO_AI_KEY with a dev server without an AI key");
  await page.goto("/mercado");
  await page.getByRole("button", { name: "Asistente" }).click();
  await page.getByRole("button", { name: QUESTION }).click();
  const alert = page.getByRole("log", { name: "Conversación con el asistente" }).getByRole("alert");
  await expect(alert).toContainText("Asistente no disponible");
  await expect(alert).toContainText("no está configurado");
});
