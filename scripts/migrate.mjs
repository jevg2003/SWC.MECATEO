// Applies pending SQL migrations from ./drizzle, then exits. Runs before `node server.js` in the image.
// A session-level advisory lock serialises concurrent runs: a second container waits, then finds nothing to do.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

// Arbitrary constant shared by every app instance ("cafe" + "migr" as bytes).
const MIGRATION_LOCK_ID = 0x63616665_6d696772n;

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("[migrate] DATABASE_URL is not set");
  process.exit(1);
}

const migrationsFolder = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "drizzle");
const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  console.log("[migrate] waiting for lock");
  await client.query("select pg_advisory_lock($1)", [MIGRATION_LOCK_ID.toString()]);
  console.log("[migrate] lock acquired, applying migrations");
  await migrate(drizzle(client), { migrationsFolder });
  console.log("[migrate] done");
} finally {
  // Closing the session also releases the lock if the unlock never runs.
  await client.query("select pg_advisory_unlock($1)", [MIGRATION_LOCK_ID.toString()]).catch(() => {});
  await client.end();
}
