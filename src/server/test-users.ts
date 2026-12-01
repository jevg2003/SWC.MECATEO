// Fake people for tests that do not read the membership from the database.
import { companyIdSchema, type CompanyId } from "@/contracts/shared/company";
import type { Actor, AppUser, Role } from "./context";

export const TEST_COMPANY = companyIdSchema.parse("00000000-0000-4000-8000-00000000c0de");

interface Extra {
  companyId?: CompanyId;
  loadsDailyPrice?: boolean;
  isOperator?: boolean;
  active?: boolean;
}

export const testActor = (email: string, role: Role, { companyId = TEST_COMPANY, loadsDailyPrice = false, isOperator = false }: Extra = {}): Actor => ({
  email,
  role,
  loadsDailyPrice,
  isOperator,
  companyId,
});

export function testUser(email: string, role: Role, extra: Extra = {}): AppUser {
  const { companyId, loadsDailyPrice } = testActor(email, role, extra);
  return { email, active: extra.active ?? true, memberships: [{ companyId, role, loadsDailyPrice }] };
}
