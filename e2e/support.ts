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
