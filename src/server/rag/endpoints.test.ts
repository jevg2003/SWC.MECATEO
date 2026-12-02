import { describe, expect, it, vi } from "vitest";
import { MAX_DOCUMENT_BYTES } from "@/contracts/documents";
import { defineEndpoint } from "../http/define-endpoint";
import { testUser } from "../test-users";
import { documentEndpoints, uploadRoute, type UploadDeps } from "./endpoints";

const env = { APP_ORIGIN: "http://localhost:3000" } as UploadDeps["env"];

function setup(role: "ADMIN" | "USER") {
  const run = vi.fn();
  const enqueue = vi.fn();
  const deps: UploadDeps = { env: { ...env, PLATFORM_OPERATOR_EMAILS: [] }, findUserByEmail: async () => testUser("a@x.co", role), run, enqueue };
  return { run, enqueue, deps };
}

/** A body that records whether anyone pulled from it. */
function upload(length: string | null, name = "a.txt", chunks: Uint8Array[] = [new Uint8Array([97])]) {
  const read = vi.fn();
  const body = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        read();
        const next = chunks.shift();
        if (next) controller.enqueue(next);
        else controller.close();
      },
    },
    { highWaterMark: 0 },
  );
  const request = new Request(`http://localhost:3000/api/documents?name=${name}`, {
    method: "POST",
    body,
    duplex: "half",
    headers: { "sec-fetch-site": "same-origin", "x-access-email": "a@x.co", ...(length === null ? {} : { "content-length": length }) },
  } as RequestInit);
  return { request, read };
}

describe("document upload", () => {
  it.each([
    ["USER", "1", "a.txt", 403],
    ["ADMIN", String(MAX_DOCUMENT_BYTES + 1), "a.txt", 413],
    ["ADMIN", null, "a.txt", 411],
    ["ADMIN", "1", "a.exe", 415],
    ["ADMIN", "1", "x.__proto__", 415],
    ["ADMIN", "1", "x.constructor", 415],
    ["ADMIN", "1", "txt", 415],
  ] as const)("refuses (%s, length %s, %s) with %i before reading the body", async (role, length, name, status) => {
    const { deps, run } = setup(role);
    const { request, read } = upload(length, name);
    expect((await uploadRoute(deps)(request)).status).toBe(status);
    expect(read).not.toHaveBeenCalled();
    expect(run).not.toHaveBeenCalled();
  });

  it("stops reading a body larger than it declared", async () => {
    const { deps, run } = setup("ADMIN");
    const { request } = upload("10", "a.txt", [new Uint8Array(MAX_DOCUMENT_BYTES), new Uint8Array(1)]);
    expect((await uploadRoute(deps)(request)).status).toBe(413);
    expect(run).not.toHaveBeenCalled();
  });

  it("saves with the Administrator audience by default and queues the ingestion", async () => {
    const { deps, run, enqueue } = setup("ADMIN");
    const id = "00000000-0000-4000-8000-000000000009";
    const values = vi.fn(() => ({ onConflictDoNothing: () => ({ returning: async () => [{ id }] }) }));
    run.mockImplementation((work: (db: unknown) => unknown) => work({ insert: () => ({ values }) }));
    expect((await uploadRoute(deps)(upload("1").request)).status).toBe(200);
    expect(values).toHaveBeenCalledWith(expect.objectContaining({ audience: "ADMIN", title: "a.txt", mime: "text/plain" }));
    expect(enqueue).toHaveBeenCalledWith(id);
  });

  it("does not let a User list, publish or delete", async () => {
    const { deps, run } = setup("USER");
    const { list, audience, remove } = documentEndpoints(run);
    for (const handle of [defineEndpoint(list, deps), defineEndpoint(audience, deps), defineEndpoint(remove, deps)]) {
      const request = new Request("http://localhost:3000/api/documents", { headers: { "x-access-email": "a@x.co" } });
      expect((await handle(request)).status).toBe(403);
    }
    expect(run).not.toHaveBeenCalled();
  });
});
