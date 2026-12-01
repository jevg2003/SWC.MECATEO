import { expect, test } from "@playwright/test";

/**
 * F4-4 as a USER: neither the network answers nor the HTML carry figures off the grid or cost names.
 * Needs a dev server whose DEV_ACCESS_EMAIL is a registered USER:
 *   E2E_PRICING_USER=1 DEV_ACCESS_EMAIL=e2e-user@example.co pnpm test:e2e e2e/precio.spec.ts
 */
test.skip(!process.env.E2E_PRICING_USER, "Set E2E_PRICING_USER with a dev server signed in as a USER");

const FORBIDDEN = /pmp|grossIncome|margin|margen|comisi|diferencial|trilla|contrato|costos?\b/i;

test("USER sees only the band", async ({ page }) => {
  const answers: string[] = [];
  page.on("response", async (response) => {
    if (response.url().includes("/api/pricing/")) answers.push(await response.text());
  });
  await page.goto("/precio");
  await page.getByLabel("Precio que piensa pagar (opcional)").fill("1880000");
  await page.getByRole("button", { name: "Consultar" }).click();
  const result = page.getByRole("region", { name: "Precio de referencia" });
  await expect(result).not.toBeEmpty();

  expect(answers.length).toBeGreaterThanOrEqual(2);
  for (const body of answers) {
    expect(body).not.toMatch(FORBIDDEN);
    const band = (JSON.parse(body) as { band?: { lowCopCarga: number; highCopCarga: number } | null }).band;
    if (band) expect([band.lowCopCarga % 50_000, band.highCopCarga % 50_000]).toEqual([0, 0]);
  }
  const main = await page.getByRole("main").innerHTML();
  expect(main).not.toMatch(FORBIDDEN);
});
