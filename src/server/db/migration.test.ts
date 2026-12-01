import { randomBytes } from "node:crypto";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasTestDb } from "./test-db";

/** 0006 on a database that already holds F3/F4 data. Runs on its own throwaway database. */
const DRIZZLE = resolve(__dirname, "../../../drizzle");
const NAME = `cafe_mig_${randomBytes(4).toString("hex")}`;
const SCOPED = ["operation", "import_batch", "cost_structure", "sale_contract", "pmp_result", "user_band", "alert", "alert_seen", "audit_log"];

/** The migrations folder as it was before multi-company. */
function folderUpTo(lastIdx: number): string {
  const dir = mkdtempSync(join(tmpdir(), "cafe-mig-"));
  cpSync(DRIZZLE, dir, { recursive: true });
  const journal = JSON.parse(readFileSync(join(dir, "meta/_journal.json"), "utf8")) as { entries: { idx: number }[] };
  journal.entries = journal.entries.filter((entry) => entry.idx <= lastIdx);
  writeFileSync(join(dir, "meta/_journal.json"), JSON.stringify(journal));
  return dir;
}

const OLD_DATA = `
insert into app_user (email, role, loads_daily_price, active) values
  ('admin@x.co', 'ADMIN', false, true), ('loader@x.co', 'USER', true, true), ('off@x.co', 'USER', false, false);
insert into import_batch (id, created_by, file_sha256, rows, summary, expires_at)
  values ('00000000-0000-4000-8000-000000000001', 'admin@x.co', 'h', '[]', '{}', now());
insert into operation (date, operation_type, coffee_type, quantity, unit, kg, fr, fr_source, unit_price, currency, price_unit, counterparty, dedupe_key, import_batch_id, created_by)
  values ('2026-11-03', 'COMPRA', 'pergamino_seco', 10, 'CARGA', 1250, 94, 'base', 2000000, 'COP', 'CARGA', 'Finca', 'k1', '00000000-0000-4000-8000-000000000001', 'admin@x.co');
insert into cost_structure (version, value) values (1, '{"marginPct":"5"}');
insert into sale_contract (contract_id, version, value) values ('00000000-0000-4000-8000-000000000002', 1, '{"name":"c"}');
insert into pmp_result (value_date, contract_id, contract_version, cost_version, coffee_type, fr, quote_versions, inputs, inputs_hash, result)
  values ('2026-11-30', '00000000-0000-4000-8000-000000000002', 1, 1, 'pergamino_seco', 94, '{}', '{}', 'h', '{}');
insert into user_band values ('2026-11-30', 'pergamino_seco', 94, 'OK', 1900000, 50000, now());
insert into alert (id, value_date, horizon_days, "use", outcome, no_signal_reason, valid_until)
  values ('00000000-0000-4000-8000-000000000003', '2026-11-30', 30, 'STORAGE', 'NO_SIGNAL', 'STALE_DATA', '2026-12-01');
insert into alert_seen (user_email, alert_id) values ('admin@x.co', '00000000-0000-4000-8000-000000000003');
insert into setting (key, value, edited_by) values ('pricing.band', '{"stepCopCarga":10000}', 'admin@x.co'), ('yield.base', '{"baseFr":"92"}', 'admin@x.co'), ('market.sources', '{"variationWarningPct":7}', 'admin@x.co');
insert into audit_log (actor, action, entity) values ('admin@x.co', 'costs.save', 'cost_structure');
`;

describe.skipIf(!hasTestDb)("migration 0006 multi-company (throwaway database)", () => {
  const base = new URL(process.env.DATABASE_URL ?? "postgres://localhost/x");
  const target = new URL(base);
  target.pathname = `/${NAME}`;
  const admin = new pg.Client({ connectionString: base.href });
  const client = new pg.Client({ connectionString: target.href });
  const dirs: string[] = [];
  const rows = async (sql: string) => (await client.query(sql)).rows;
  const count = async (table: string, where = "true") => Number((await rows(`select count(*) as n from ${table} where ${where}`))[0].n);

  beforeAll(async () => {
    await admin.connect();
    await admin.query(`create database ${NAME}`);
    await client.connect();
    dirs.push(folderUpTo(5));
    await migrate(drizzle(client), { migrationsFolder: dirs[0]! });
    await client.query(OLD_DATA);
  }, 60_000);

  afterAll(async () => {
    await client.end().catch(() => {});
    await admin.query(`drop database if exists ${NAME} with (force)`);
    await admin.end();
    for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
  });

  it("moves every existing row into the initial company, drops none, and a second run applies nothing", async () => {
    const tables = [...SCOPED, "app_user"];
    const before = await Promise.all(tables.map((table) => count(table)));
    const settings = await count("setting");

    await migrate(drizzle(client), { migrationsFolder: DRIZZLE });
    const applied = await count("drizzle.__drizzle_migrations");
    await migrate(drizzle(client), { migrationsFolder: DRIZZLE });
    expect(await count("drizzle.__drizzle_migrations")).toBe(applied);

    expect(await Promise.all(tables.map((table) => count(table)))).toEqual(before);
    const [company] = await rows("select id, slug, name from company");
    expect(company).toMatchObject({ slug: "cafe-cali", name: "Comercializadora de café" });
    for (const table of SCOPED) expect([table, await count(table, `company_id = '${company.id}'`)]).toEqual([table, await count(table)]);
    expect(await rows("select email, role, loads_daily_price, company_id from company_member order by email")).toEqual([
      { email: "admin@x.co", role: "ADMIN", loads_daily_price: false, company_id: company.id },
      { email: "loader@x.co", role: "USER", loads_daily_price: true, company_id: company.id },
      { email: "off@x.co", role: "USER", loads_daily_price: false, company_id: company.id },
    ]);
    expect(await rows("select key from setting")).toEqual([{ key: "market.sources" }]);
    expect(await rows("select key, edited_by from company_setting order by key")).toEqual([
      { key: "pricing.band", edited_by: "admin@x.co" },
      { key: "yield.base", edited_by: "admin@x.co" },
    ]);
    expect((await count("setting")) + (await count("company_setting"))).toBe(settings);
    expect(await count("company_coffee_type", "enabled")).toBe(await count("coffee_type"));
  }, 60_000);

  it("keeps duplicate keys and versions unique per company only", async () => {
    const [{ id }] = await rows("insert into company (slug, name, created_by) values ('b', 'B', 'x') returning id");
    await client.query(`insert into cost_structure (company_id, version, value) values ('${id}', 1, '{}')`);
    await client.query(`insert into user_band (company_id, value_date, coffee_type, fr, status, step_cop_carga, published_at) values ('${id}', '2026-11-30', 'pergamino_seco', 94, 'NOT_VIABLE', 1, now())`);
    await client.query(`insert into alert (company_id, value_date, horizon_days, "use", outcome, valid_until) values ('${id}', '2026-11-30', 30, 'STORAGE', 'NO_SIGNAL', '2026-12-01')`);
    const duplicate = `insert into operation (company_id, date, operation_type, coffee_type, quantity, unit, kg, fr, fr_source, unit_price, currency, price_unit, counterparty, dedupe_key, created_by)
      select '${id}', date, operation_type, coffee_type, quantity, unit, kg, fr, fr_source, unit_price, currency, price_unit, counterparty, dedupe_key, created_by from operation limit 1`;
    await client.query(duplicate);
    await expect(client.query(duplicate)).rejects.toMatchObject({ code: "23505" });
  });
});
