import { z } from "zod";

const emailList = z
  .string()
  .default("")
  .transform((list) => list.split(",").map((email) => email.trim()).filter(Boolean))
  .pipe(z.array(z.email()));

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    // Expected Origin for writes when the browser does not send Sec-Fetch-Site.
    APP_ORIGIN: z.url(),
    DEV_ACCESS_EMAIL: z.email().optional(),
    // Comma-separated; read only while the initial company has no ADMIN (DEC-11).
    BOOTSTRAP_ADMIN_EMAILS: emailList,
    // Who may create companies and write the data every company shares. Unset: BOOTSTRAP_ADMIN_EMAILS.
    PLATFORM_OPERATOR_EMAILS: emailList,
  })
  // The dev identity fallback must never reach a non-development build (plan §11, risk 1).
  .transform((env) => ({
    ...env,
    DEV_ACCESS_EMAIL: env.NODE_ENV === "development" ? env.DEV_ACCESS_EMAIL : undefined,
    PLATFORM_OPERATOR_EMAILS: env.PLATFORM_OPERATOR_EMAILS.length > 0 ? env.PLATFORM_OPERATOR_EMAILS : env.BOOTSTRAP_ADMIN_EMAILS,
  }));

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid environment: ${Object.keys(z.flattenError(result.error).fieldErrors).join(", ")}`);
  }
  return result.data;
}

let cached: Env | undefined;

/** Parsed on first use, never at import, so `next build` works without DATABASE_URL. */
export function getEnv(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}
