import { defineConfig } from "drizzle-kit";

// `generate` only reads the schema; `DATABASE_URL` is needed for `drizzle-kit studio`/`push`, never for builds.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
  strict: true,
});
