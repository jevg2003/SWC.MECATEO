import { describe, expect, it } from "vitest";
import { buildFuentesStatus } from "./status";

describe("buildFuentesStatus", () => {
  it("reports the source flags as booleans only", () => {
    const status = buildFuentesStatus({ FEATURE_NEWS_RSS: "false", FEATURE_GOOGLE_NEWS: "true" });
    expect(status.flags).toEqual({ newsRss: false, googleNews: true, fncPdf: false, nyCoffee: false });
    expect(Object.keys(status)).toEqual(["flags", "access"]);
  });

  it("reports whether Cloudflare Access is enforced, as a boolean only", () => {
    const env = { CF_ACCESS_TEAM_DOMAIN: "team.cloudflareaccess.com", CF_ACCESS_AUD: "aud-secret-tag" };
    expect(buildFuentesStatus(env).access).toEqual({ enforced: true });
    expect(JSON.stringify(buildFuentesStatus(env))).not.toContain("aud-secret-tag");
    expect(JSON.stringify(buildFuentesStatus(env))).not.toContain("team.cloudflareaccess.com");
  });

  it("reports Access as not enforced when it is not configured or switched off", () => {
    expect(buildFuentesStatus({}).access).toEqual({ enforced: false });
    expect(buildFuentesStatus({ CF_ACCESS_TEAM_DOMAIN: "t", CF_ACCESS_AUD: "a", CF_ACCESS_ENFORCE: "off" }).access).toEqual({ enforced: false });
  });
});
