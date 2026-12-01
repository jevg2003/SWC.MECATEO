import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    // UI tests pass alone but cross 5 s when 160+ files run in parallel on one machine.
    testTimeout: 20_000,
    environment: "node",
    setupFiles: ["./vitest.setup.ts"],
    include: ["src/**/*.test.{ts,tsx}", "next.config.test.ts"],
  },
});
