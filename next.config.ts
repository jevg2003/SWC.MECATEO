import type { NextConfig } from "next";
import path from "node:path";
import { LEGACY_REDIRECTS } from "./src/lib/legacy-redirects";

/** Origins the browser calls directly (client adapters). Everything else goes through our own `/api` routes. */
const BROWSER_CONNECT_ORIGINS = ["https://www.datos.gov.co"];

/**
 * Static CSP (no nonce): a nonce forces dynamic rendering and conflicts with PPR.
 * `'unsafe-inline'` is needed for the Next inline bootstrap scripts and the styles of the UI libraries.
 */
export function buildContentSecurityPolicy({ dev }: { dev: boolean }): string {
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "connect-src": ["'self'", ...BROWSER_CONNECT_ORIGINS, ...(dev ? ["ws:", "wss:"] : [])],
    "img-src": ["'self'", "data:", "blob:"],
    "style-src": ["'self'", "'unsafe-inline'"],
    "script-src": ["'self'", "'unsafe-inline'", ...(dev ? ["'unsafe-eval'"] : [])],
    "frame-ancestors": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
  };
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ");
}

const securityHeaders = [
  // Report-Only first: violations show in the console without blocking. Switch to
  // "Content-Security-Policy" once the post-deploy review shows no violations.
  { key: "Content-Security-Policy-Report-Only", value: buildContentSecurityPolicy({ dev: process.env.NODE_ENV !== "production" }) },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Only the container build sets NEXT_OUTPUT=standalone. Vercel and `pnpm start` keep the default output.
  ...(process.env.NEXT_OUTPUT === "standalone" ? { output: "standalone" as const } : {}),
  turbopack: { root: path.resolve(__dirname) },
  // Kept as real node_modules in the server bundle and in .next/standalone (scripts/migrate.mjs uses them too).
  serverExternalPackages: ["pg", "pg-boss", "drizzle-orm", "@huggingface/transformers", "onnxruntime-node"],
  // Option A of F0-2: ship the SQL migrations next to server.js.
  outputFileTracingIncludes: { "/*": ["./drizzle/**/*", "./node_modules/drizzle-orm/**/*"] },
  // The browser runtime of the embeddings library is never used on the server.
  outputFileTracingExcludes: { "/*": ["./node_modules/.pnpm/onnxruntime-web*/**/*"] },
  // Bookmarks of the old 17-item navigation land on the tab that replaced them.
  async redirects() {
    return LEGACY_REDIRECTS.map(({ source, destination, permanent }) => ({ source, destination, permanent }));
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
