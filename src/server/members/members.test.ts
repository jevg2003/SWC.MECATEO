import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { inviteMemberInput } from "@/contracts/members";
import { findAppUserByEmail } from "../db/app-user-repository";
import { auditLog } from "../db/schema";
import { addMember, createTestCompany, hasTestDb, useTestDb } from "../db/test-db";
import { parseEnv } from "../env";
import { defineEndpoint, type EndpointDeps } from "../http/define-endpoint";
import { testActor, testUser } from "../test-users";
import { inviteMemberEndpoint, listMembersEndpoint, setMemberActiveEndpoint } from "./endpoints";
import { changeMemberActive, inviteMember, listMembers } from "./members";

const ORIGIN = "https://swc.example.co";
const env = parseEnv({ NODE_ENV: "test", DATABASE_URL: "postgres://localhost/x", APP_ORIGIN: ORIGIN });

describe("members endpoints", () => {
  const deps: EndpointDeps = { env, findUserByEmail: async () => testUser("user@x.co", "USER") };
  const headers = { "sec-fetch-site": "same-origin", "content-type": "application/json", "x-access-email": "user@x.co" };

  it.each([
    ["GET", listMembersEndpoint, undefined],
    ["POST", inviteMemberEndpoint, { email: "n@x.co", role: "ADMIN" }],
    ["PATCH", setMemberActiveEndpoint, { email: "n@x.co", active: false }],
  ] as const)("answers 403 to a USER on %s, without touching the database", async (method, endpoint, body) => {
    // eslint-disable-next-line typescript/no-explicit-any
    const response = await defineEndpoint(endpoint as any, deps)(new Request(`${ORIGIN}/api/members`, { method, headers, body: body && JSON.stringify(body) }));
    expect(response.status).toBe(403);
  });
});

describe.skipIf(!hasTestDb)("members of a company (Postgres)", () => {
  const { rollback } = useTestDb();
  const invite = (email: string, role: "ADMIN" | "USER") => inviteMemberInput.parse({ email, role });

  it("invites with a role into the actor's company only, and audits it", () =>
    rollback(async ({ db }) => {
      const [a, b] = [await createTestCompany(db), await createTestCompany(db)];
      const admin = testActor("boss@x.co", "ADMIN", { companyId: a });
      await inviteMember(db, invite(" New@X.co ", "USER"), admin);

      expect(await listMembers(db, a)).toEqual([{ email: "new@x.co", role: "USER", active: true }]);
      expect(await listMembers(db, b)).toEqual([]);
      expect((await findAppUserByEmail(db, "new@x.co"))?.memberships).toEqual([{ companyId: a, role: "USER", loadsDailyPrice: false }]);
      const logged = await db.select().from(auditLog).where(and(eq(auditLog.companyId, a), eq(auditLog.action, "member.invite")));
      expect(logged).toMatchObject([{ actor: "boss@x.co", entity: "member:new@x.co", after: { role: "USER" } }]);
      // Inviting an active member never changes their role.
      await expect(inviteMember(db, invite("new@x.co", "ADMIN"), admin)).rejects.toMatchObject({ code: "CONFLICT" });
    }));

  it("deactivates, reactivates on a new invitation, and never removes the last ADMIN", () =>
    rollback(async ({ db }) => {
      const a = await createTestCompany(db);
      await addMember(db, a, "boss@x.co", "ADMIN");
      await addMember(db, a, "worker@x.co", "USER");
      const admin = testActor("boss@x.co", "ADMIN", { companyId: a });

      await expect(changeMemberActive(db, { email: "boss@x.co", active: false }, admin)).rejects.toMatchObject({ code: "LAST_ADMIN" });
      await changeMemberActive(db, { email: "worker@x.co", active: false }, admin);
      expect((await findAppUserByEmail(db, "worker@x.co"))?.memberships).toEqual([]);
      const logged = await db.select().from(auditLog).where(and(eq(auditLog.companyId, a), eq(auditLog.action, "member.deactivate")));
      expect(logged).toMatchObject([{ actor: "boss@x.co", entity: "member:worker@x.co" }]);

      await inviteMember(db, invite("worker@x.co", "ADMIN"), admin);
      expect(await listMembers(db, a)).toContainEqual({ email: "worker@x.co", role: "ADMIN", active: true });
      await changeMemberActive(db, { email: "boss@x.co", active: false }, admin);
    }));

  it("cannot touch a member of another company", () =>
    rollback(async ({ db }) => {
      const [a, b] = [await createTestCompany(db), await createTestCompany(db)];
      await addMember(db, b, "other@x.co", "USER");
      const admin = testActor("boss@x.co", "ADMIN", { companyId: a });
      await expect(changeMemberActive(db, { email: "other@x.co", active: false }, admin)).rejects.toMatchObject({ code: "NOT_FOUND" });
    }));
});
