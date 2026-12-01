import { describe, expect, it, vi } from "vitest";
import { MAX_ATTACHMENT_BYTES, MAX_ATTACHMENT_CHARS } from "@/contracts/assistant";
import { DocumentError } from "../rag/extract";
import { testUser } from "../test-users";
import { attachmentRoute, type AttachmentDeps } from "./attachment";

const env = { APP_ORIGIN: "http://localhost:3000", PLATFORM_OPERATOR_EMAILS: [] } as unknown as AttachmentDeps["env"];

function call(deps: Partial<AttachmentDeps>, { length = "5", name = "a.txt", email = "u@x.co", body = "hola!" }: { length?: string | null; name?: string; email?: string; body?: string } = {}) {
  const route = attachmentRoute({ env, findUserByEmail: async () => testUser("u@x.co", "USER"), ...deps });
  return route(
    new Request(`http://localhost:3000/api/assistant/attachment?name=${name}`, {
      method: "POST",
      body,
      headers: { "sec-fetch-site": "same-origin", "x-access-email": email, ...(length === null ? {} : { "content-length": length }) },
    }),
  );
}

describe("attachment extraction", () => {
  it("returns the text of the file and stores nothing", async () => {
    const extract = vi.fn(async () => "Texto del archivo");
    const response = await call({ extract });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ name: "a.txt", text: "Texto del archivo", truncated: false });
    expect(extract).toHaveBeenCalledWith("text/plain", expect.any(Buffer), { truncate: true });
  });

  it("cuts a long text to the limit and says so", async () => {
    const response = await call({ extract: async () => "a".repeat(MAX_ATTACHMENT_CHARS + 10) });
    const body = (await response.json()) as { text: string; truncated: boolean };
    expect(body.text).toHaveLength(MAX_ATTACHMENT_CHARS);
    expect(body.truncated).toBe(true);
  });

  it.each([
    ["no length", null, "a.txt", 411],
    ["too big", String(MAX_ATTACHMENT_BYTES + 1), "a.txt", 413],
    ["unknown type", "5", "a.exe", 415],
    ["inherited name", "5", "x.constructor", 415],
  ] as const)("refuses %s with %i before extracting", async (_label, length, name, status) => {
    const extract = vi.fn();
    expect((await call({ extract }, { length, name })).status).toBe(status);
    expect(extract).not.toHaveBeenCalled();
  });

  it("refuses someone who is not registered", async () => {
    const extract = vi.fn();
    const response = await call({ extract, findUserByEmail: async () => null });
    expect(response.status).toBeGreaterThanOrEqual(401);
    expect(extract).not.toHaveBeenCalled();
  });

  it("answers 422 with the reason when the file cannot be read", async () => {
    const response = await call({ extract: async () => Promise.reject(new DocumentError("No se pudo leer el PDF.")) });
    expect(response.status).toBe(422);
    expect(JSON.stringify(await response.json())).toContain("No se pudo leer el PDF.");
  });
});

describe("attachment extraction: limits", () => {
  it("refuses a request from another origin before reading anything", async () => {
    const extract = vi.fn();
    const route = attachmentRoute({ env, findUserByEmail: async () => testUser("u@x.co", "USER"), extract });
    const response = await route(
      new Request("http://localhost:3000/api/assistant/attachment?name=a.txt", { method: "POST", body: "hola!", headers: { origin: "https://evil.example", "content-length": "5", "x-access-email": "u@x.co" } }),
    );
    expect(response.status).toBe(403);
    expect(extract).not.toHaveBeenCalled();
  });

  it("stops reading a body larger than it declared", async () => {
    const extract = vi.fn();
    const big = "a".repeat(MAX_ATTACHMENT_BYTES + 1);
    expect((await call({ extract }, { length: "5", body: big })).status).toBe(413);
    expect(extract).not.toHaveBeenCalled();
  });

  it("refuses an empty file and a name that is too long", async () => {
    const extract = vi.fn();
    expect((await call({ extract }, { length: "0", body: "" })).status).toBe(400);
    expect((await call({ extract }, { name: `${"a".repeat(130)}.txt` })).status).toBe(400);
    expect(extract).not.toHaveBeenCalled();
  });

  it("answers 429 after the allowed number of files in the window", async () => {
    const route = attachmentRoute({ env, findUserByEmail: async () => testUser("u@x.co", "USER"), extract: async () => "x" });
    const send = () =>
      route(new Request("http://localhost:3000/api/assistant/attachment?name=a.txt", { method: "POST", body: "hola!", headers: { "sec-fetch-site": "same-origin", "content-length": "5", "x-access-email": "u@x.co" } }));
    const statuses = [];
    for (let i = 0; i < 9; i++) statuses.push((await send()).status);
    expect(statuses.slice(0, 8)).toEqual(Array(8).fill(200));
    expect(statuses[8]).toBe(429);
  });

  it("asks the extractor to cut a long text instead of refusing it", async () => {
    const extract = vi.fn(async () => "x");
    await call({ extract });
    expect(extract).toHaveBeenCalledWith("text/plain", expect.any(Buffer), { truncate: true });
  });
});
