import { sql } from "drizzle-orm";
import type { AppUser } from "../context";
import { getDb } from "./client";
import { appUser } from "./schema";

export async function findAppUserByEmail(email: string): Promise<AppUser | null> {
  const [row] = await getDb()
    .select({ email: appUser.email, role: appUser.role, active: appUser.active })
    .from(appUser)
    .where(sql`lower(${appUser.email}) = lower(${email})`)
    .limit(1);
  return row ?? null;
}
