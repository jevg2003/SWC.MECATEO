// Local playground: throwaway database + SAMPLE data + `next dev` on :3200. Never for production.
// Usage: node scripts/playground.mjs [--reset] [--role ADMIN|USER]      (Postgres: docker compose up -d)
// Ctrl+C stops the server; the database stays. --reset drops and recreates it.
import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import pg from "pg";
import { PgBoss } from "pg-boss";

const DB_NAME = process.env.PLAYGROUND_DB ?? "cafe_playground";
const PORT = 3200;
const ORIGIN = `http://localhost:${PORT}`;
const EMAILS = { ADMIN: "admin@playground.local", USER: "user@playground.local" };
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const serverUrl = (db) => `postgres://cafe:cafe@localhost:5433/${db}`;

const isPlayground = (name) => /^[a-z0-9_]*playground[a-z0-9_]*$/.test(name);
assert.deepEqual(["cafe_playground", "cafe", "postgres", 'x_playground";drop'].map(isPlayground), [true, false, false, false]);
if (!isPlayground(DB_NAME)) throw new Error(`Refusing database "${DB_NAME}": its name must contain "playground"`);

const { values: args } = parseArgs({ options: { reset: { type: "boolean", default: false }, role: { type: "string", default: "ADMIN" } } });
const role = args.role.toUpperCase();
if (!(role in EMAILS)) throw new Error("--role must be ADMIN or USER");

async function withClient(db, work) {
  const client = new pg.Client({ connectionString: serverUrl(db), connectionTimeoutMillis: 10_000 });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

await withClient("postgres", async (c) => {
  if (args.reset) await c.query(`drop database if exists "${DB_NAME}" with (force)`);
  const found = await c.query("select 1 from pg_database where datname = $1", [DB_NAME]);
  if (found.rowCount === 0) await c.query(`create database "${DB_NAME}"`);
});

const dbEnv = { ...process.env, DATABASE_URL: serverUrl(DB_NAME) };
const migrated = spawnSync(process.execPath, [path.join(ROOT, "scripts", "migrate.mjs")], { env: dbEnv, stdio: "inherit", timeout: 120_000 });
if (migrated.status !== 0) throw new Error("Migrations failed");

// Empty strings win over .env.local, so no real AI key or Access setting reaches the server.
const appEnv = (email) => ({
  ...dbEnv,
  NODE_ENV: "development",
  APP_ORIGIN: ORIGIN,
  DEV_ACCESS_EMAIL: email,
  BOOTSTRAP_ADMIN_EMAILS: EMAILS.ADMIN,
  PLATFORM_OPERATOR_EMAILS: EMAILS.ADMIN,
  OPENAI_API_KEY: "",
  OPENROUTER_API_KEY: "",
  AI_PROVIDER: "openai",
  AI_FALLBACK_PROVIDER: "none",
  AI_MODEL: "",
  AI_FALLBACK_MODEL: "",
  CF_ACCESS_TEAM_DOMAIN: "",
  CF_ACCESS_AUD: "",
  FEATURE_FNC_PDF: "false",
});

let server;
function stopServer() {
  if (!server?.pid || server.exitCode !== null) return;
  // Only the process tree this script started.
  if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(server.pid), "/T", "/F"], { stdio: "ignore" });
  else process.kill(-server.pid, "SIGTERM");
}
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => (stopServer(), process.exit(0)));

async function startServer(email) {
  // A stale Turbopack cache makes the page reload endlessly ("HMR hash mismatch"); it is regenerable, so start clean.
  rmSync(path.join(ROOT, ".next", "dev"), { recursive: true, force: true });
  const next = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
  server = spawn(process.execPath, [next, "dev", "-p", String(PORT)], { cwd: ROOT, env: appEnv(email), stdio: "inherit", detached: process.platform !== "win32" });
  for (const deadline = Date.now() + 180_000; Date.now() < deadline; ) {
    if (server.exitCode !== null) throw new Error("next dev exited (is another dev server running in this folder?)");
    const ok = await fetch(`${ORIGIN}/api/mercado`, { signal: AbortSignal.timeout(90_000) }).then((r) => r.ok, () => false);
    if (ok) return;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  stopServer();
  throw new Error("next dev did not answer in 180 s");
}

async function call(url, body, init = {}) {
  const response = await fetch(`${ORIGIN}${url}`, {
    method: "POST",
    headers: { origin: ORIGIN, "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(90_000),
    ...init,
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`seed ${url}: ${response.status} ${text}`);
  return JSON.parse(text);
}

const SEEDED = "[MUESTRA] Comercializadora del Valle";

/** Rows with no public API (market history, news, members), written straight to the playground. */
async function seedRows(c) {
  const { rows } = await c.query("update company set name = $1, brand = $2 where slug = 'cafe-cali' returning id", [SEEDED, { displayName: SEEDED }]);
  const companyId = rows[0].id;
  for (const [role_, email] of Object.entries(EMAILS)) {
    await c.query("insert into app_user (email) values ($1) on conflict do nothing", [email]);
    await c.query(
      "insert into company_member (company_id, email, role) values ($1, $2, $3) on conflict (company_id, email) do update set role = excluded.role",
      [companyId, email, role_],
    );
  }
  await c.query("insert into company_coffee_type (company_id, code) select $1, code from coffee_type on conflict do nothing", [companyId]);
  const today = new Date(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date()));
  for (let back = 56, i = 0; back >= 0; back--, i++) {
    const day = new Date(today.getTime() - back * 86_400_000);
    if (day.getUTCDay() === 0 || day.getUTCDay() === 6) continue;
    const date = day.toISOString().slice(0, 10);
    const wave = Math.sin(i / 6);
    for (const [indicator, value, unit] of [
      ["FNC_FR94", Math.round(2_500_000 + wave * 90_000 + i * 1000), "COP/carga"],
      ["KC_CLOSE", (300 + wave * 12 + i * 0.1).toFixed(2), "USc/lb"],
      ["FNC_PASILLA", Math.round(12_000 + wave * 300), "COP/kg"],
    ]) {
      await c.query(
        "insert into quote (indicator, value_date, value, unit, source, entered_by) values ($1, $2, $3, $4, 'MUESTRA', 'muestra@playground.local') on conflict do nothing",
        [indicator, date, value, unit],
      );
    }
    await c.query("insert into trm_rate (valid_from, valid_to, value) values ($1, $1, $2) on conflict do nothing", [date, (3900 + wave * 80).toFixed(2)]);
  }
  await c.query(
    `insert into news_item (url, id, title, outlet, feed_id, via, published_at, coffee, captured_at)
     values ('https://example.com/muestra-cafe', 'muestra-1', '[MUESTRA] Cosecha cafetera: noticia de ejemplo', 'Muestra', 'muestra', 'rss', now() - interval '7 days', true, now())
     on conflict do nothing`,
  );
  // The band is only published after 17:00 Bogota: a SAMPLE one for the previous weekday lets the USER view show something at any hour.
  const previous = new Date(today);
  do previous.setUTCDate(previous.getUTCDate() - 1);
  while (previous.getUTCDay() === 0 || previous.getUTCDay() === 6);
  await c.query(
    `insert into user_band (company_id, value_date, coffee_type, fr, status, low_cop_carga, step_cop_carga, published_at)
     values ($1, $2, 'pergamino_seco', 94, 'OK', 2350000, 50000, now()) on conflict do nothing`,
    [companyId, previous.toISOString().slice(0, 10)],
  );
}

/** Runs the app's own alert job once instead of waiting for its 17:30 cron. */
async function evaluateAlertsNow() {
  const boss = new PgBoss({ connectionString: serverUrl(DB_NAME), supervise: false, schedule: false, migrate: false });
  await boss.start();
  await boss.send("signals.evaluate", null, { singletonKey: "signals.evaluate" });
  await boss.stop();
}

/** Everything with a real endpoint goes through it, so the sample data passes the app's own validation. */
async function seedThroughApi() {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
  const concept = (name, value) => ({ concept: name, appliesTo: ["INTERNATIONAL", "NATIONAL"], cost: { mode: "FIXED", value, unit: "COP_CARGA" } });
  await call("/api/pricing/costs", {
    costs: { concepts: [concept("PLANT_TRANSPORT", "30000"), concept("MILLING", "45000"), concept("COMMISSION", "20000"), concept("CERTIFICATION", "15000")], marginPct: "5" },
  });
  await call("/api/pricing/contracts", {
    contract: {
      name: "[MUESTRA] Venta nacional FNC",
      coffeeType: "pergamino_seco",
      formula: { variant: "NAT_FNC_DAY", adjustment: { mode: "PCT", value: "3" } },
      pasilla: "ZERO",
      pasillaOwnPriceCopKg: null,
      active: true,
      isReference: true,
      counterparty: "[MUESTRA] Aliado comercial",
    },
  });
  const operation = { fecha: today, tipo_cafe: "pergamino_seco", cantidad: "10", unidad: "CARGA", moneda: "COP", unidad_precio: "CARGA", factor_rendimiento: "94" };
  await call("/api/operations", { ...operation, tipo_operacion: "COMPRA", precio_unitario: "2400000", contraparte: "[MUESTRA] Productor" });
  await call("/api/operations", { ...operation, tipo_operacion: "VENTA", tipo_venta: "NACIONAL", precio_unitario: "2650000", contraparte: "[MUESTRA] Aliado" });
  const { id } = await call("/api/competition/competitors", { name: "[MUESTRA] Cooperativa", kind: "cooperativa" });
  await call("/api/competition", { competitorId: id, date: today, coffeeType: "pergamino_seco", price: "2480000", unit: "CARGA" });
  await call("/api/documents?name=muestra-politica-de-compra.txt&audience=ALL", null, {
    headers: { origin: ORIGIN, "content-type": "text/plain" },
    body: "[MUESTRA] Politica de compra: se recibe cafe pergamino seco con humedad entre 10 y 12 por ciento.\n",
  });
}

const seeded = await withClient(DB_NAME, async (c) => (await c.query("select 1 from company where name = $1", [SEEDED])).rowCount > 0);
if (!seeded) {
  await withClient(DB_NAME, seedRows);
  await startServer(EMAILS.ADMIN);
  try {
    await seedThroughApi();
    await evaluateAlertsNow();
  } catch (error) {
    stopServer();
    throw error;
  }
  if (role !== "ADMIN") {
    stopServer();
    await startServer(EMAILS[role]);
  }
} else {
  await startServer(EMAILS[role]);
}
console.log(`\n[playground] ready: ${ORIGIN}  database=${DB_NAME}  signed in as ${EMAILS[role]} (${role}). Ctrl+C stops.\n`);
server.on("exit", (code) => process.exit(code ?? 0));
