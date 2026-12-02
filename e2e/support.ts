import type { Page } from "@playwright/test";
import type pg from "pg";

/**
 * Registers `email` as ADMIN of the company the migrations create (cafe-cali) and returns its id: without a
 * `company_member` row every request answers "Pendiente de alta".
 */
export async function seedAdmin(pool: pg.Pool, email: string): Promise<string> {
  await pool.query("insert into app_user (email) values ($1) on conflict (lower(email)) do update set active = true", [email]);
  const { rows } = await pool.query<{ company_id: string }>(
    `insert into company_member (company_id, email, role)
     select c.id, u.email, 'ADMIN' from company c, app_user u where c.slug = 'cafe-cali' and lower(u.email) = lower($1)
     on conflict (company_id, email) do update set role = 'ADMIN', active = true
     returning company_id`,
    [email],
  );
  return rows[0]!.company_id;
}

/** Mocks `/api/chat` with a plain-text AI SDK stream, so no provider is ever called. Returns the request bodies. */
export async function mockChat(page: Page, answer: string) {
  const bodies: Array<Record<string, unknown>> = [];
  const chunks = [
    { type: "start" },
    { type: "text-start", id: "t1" },
    { type: "text-delta", id: "t1", delta: answer },
    { type: "text-end", id: "t1" },
    { type: "finish" },
  ];
  await page.route("**/api/chat", async (route) => {
    bodies.push(route.request().postDataJSON() as Record<string, unknown>);
    await route.fulfill({
      status: 200,
      headers: { "content-type": "text/event-stream", "x-vercel-ai-ui-message-stream": "v1" },
      body: [...chunks.map((chunk) => `data: ${JSON.stringify(chunk)}\n\n`), "data: [DONE]\n\n"].join(""),
    });
  });
  return bodies;
}
