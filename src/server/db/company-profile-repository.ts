import { randomUUID } from "node:crypto";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { CompanySummary } from "@/contracts/companies";
import type { CompanyId } from "@/contracts/shared/company";
import { companyProfileSchema, emptyProfile, type CreateCompanyInput } from "@/core/company/profile";
import type { Db } from "./client";
import { INITIAL_COMPANY_SLUG } from "./company-repository";
import { appUser, auditLog, coffeeType, company, companyCoffeeType, companyMember, unit } from "./schema";

/** The person's active companies, oldest membership first. */
export async function companiesOf(db: Db, email: string): Promise<CompanySummary[]> {
  const rows = await db
    .select({ id: company.id, slug: company.slug, name: company.name, profile: company.profile, brand: company.brand, role: companyMember.role })
    .from(companyMember)
    .innerJoin(company, eq(company.id, companyMember.companyId))
    .where(and(sql`lower(${companyMember.email}) = lower(${email})`, eq(companyMember.active, true), isNull(company.archivedAt)))
    .orderBy(asc(companyMember.createdAt), asc(companyMember.companyId));
  return rows.map((row) => {
    // The migrated company has an empty profile: it reads as the defaults.
    const parsed = companyProfileSchema.safeParse(row.profile);
    const profile = parsed.success ? parsed.data : emptyProfile();
    const brand = (row.brand as { displayName?: unknown }).displayName;
    return {
      id: row.id,
      name: row.name,
      displayName: typeof brand === "string" && brand ? brand : row.name,
      role: row.role,
      city: profile.city,
      activity: profile.activity,
      newsTerms: profile.newsTerms,
      initial: row.slug === INITIAL_COMPANY_SLUG,
    };
  });
}

/** What the onboarding offers: the active entries of the shared catalog. */
export async function catalogOptions(db: Db) {
  const coffeeTypes = await db.select({ code: coffeeType.code, name: coffeeType.name }).from(coffeeType).where(eq(coffeeType.active, true)).orderBy(asc(coffeeType.name));
  const units = await db.select({ code: unit.code, name: unit.name }).from(unit).where(eq(unit.active, true)).orderBy(asc(unit.name));
  return { coffeeTypes, units };
}

/**
 * Company, creator as ADMIN, enabled coffee types and audit row. Settings and costs start from their schema
 * defaults, so nothing is copied. Must run inside a transaction.
 */
export async function createCompany(db: Db, input: CreateCompanyInput, creator: string): Promise<CompanyId> {
  const [row] = await db
    .insert(company)
    .values({
      slug: `c-${randomUUID()}`,
      name: input.name,
      nit: input.nit ?? null,
      profile: input.profile,
      brand: { displayName: input.brand },
      createdBy: creator,
    })
    .returning({ id: company.id });
  const companyId = row!.id;

  // The membership keeps the stored spelling of the email.
  const [existing] = await db.select({ email: appUser.email }).from(appUser).where(sql`lower(${appUser.email}) = lower(${creator})`);
  const email = existing?.email ?? creator;
  if (!existing) await db.insert(appUser).values({ email });
  await db.insert(companyMember).values({ companyId, email, role: "ADMIN" });

  // Only codes that exist in the catalog; choosing none enables every type.
  const wanted = input.profile.coffeeTypes;
  const types = await db
    .select({ code: coffeeType.code })
    .from(coffeeType)
    .where(wanted.length > 0 ? inArray(coffeeType.code, wanted) : undefined);
  if (types.length > 0) await db.insert(companyCoffeeType).values(types.map(({ code }) => ({ companyId, code })));

  await db.insert(auditLog).values({ companyId, actor: email, action: "company.create", entity: `company:${companyId}`, after: input });
  return companyId;
}
