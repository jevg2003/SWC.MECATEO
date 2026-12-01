import { describe, expect, it } from "vitest";
import { buildGroups, type GroupInputs } from "./build-rows";
import type { Snapshot } from "./snapshots";

const retry = () => {};
const ok: Snapshot = { state: "ok", lastSuccess: 10, retry };
const status = { flags: { newsRss: true, googleNews: true, fncPdf: false, nyCoffee: false }, access: { enforced: true } };

function inputs(overrides: Partial<GroupInputs> = {}): GroupInputs {
  return {
    trm: ok,
    news: { snapshot: ok, feeds: [{ id: "portafolio", outlet: "Portafolio", status: "ok", count: 4 }, { id: "google-news", outlet: "Google News", status: "error", count: 0, httpStatus: 429, message: "Google News limitó las consultas." }], off: false, fetchedAt: 10 },
    status: { state: "ok", data: status },
    ...overrides,
  };
}

const flat = (groups: ReturnType<typeof buildGroups>) => groups.flatMap((group) => group.rows);
const find = (groups: ReturnType<typeof buildGroups>, id: string) => flat(groups).find((row) => row.entry.id === id);

describe("buildGroups", () => {
  it("lists every source of the catalog once", () => {
    const ids = flat(buildGroups(inputs())).map((row) => row.entry.id);
    expect(ids).toEqual(["trm", "fnc", "portafolio", "larepublica", "eltiempo", "valora", "elcolombiano", "google-news", "access"]);
  });

  it("maps per-feed health from /api/news", () => {
    const groups = buildGroups(inputs());
    expect(find(groups, "portafolio")?.snapshot.state).toBe("ok");
    expect(find(groups, "google-news")?.snapshot).toMatchObject({ state: "error", error: { kind: "rate_limited" } });
  });

  it("marks feeds missing from the answer as unchecked", () => {
    expect(find(buildGroups(inputs()), "larepublica")?.snapshot.state).toBe("unchecked");
  });

  it("marks every feed disabled when the news source is off", () => {
    const groups = buildGroups(inputs({ news: { snapshot: ok, feeds: [], off: true, fetchedAt: 10 } }));
    expect(find(groups, "portafolio")?.snapshot.state).toBe("disabled");
  });

  it("shows the server flag and lets it override the state", () => {
    const off = { ...status, flags: { ...status.flags, googleNews: false } };
    const groups = buildGroups(inputs({ status: { state: "ok", data: off } }));
    expect(find(groups, "google-news")).toMatchObject({ flag: false, snapshot: { state: "disabled" } });
    expect(find(groups, "portafolio")?.flag).toBe(true);
    expect(find(groups, "trm")?.flag).toBeUndefined();
  });

  it("keeps the FNC manual entry available whatever the PDF flag says", () => {
    expect(find(buildGroups(inputs()), "fnc")).toMatchObject({ flag: false, snapshot: { state: "unchecked", detail: "Ingreso manual diario; captura automática apagada" } });
    const on = buildGroups(inputs({ status: { state: "ok", data: { ...status, flags: { ...status.flags, fncPdf: true, nyCoffee: false } } } }));
    expect(find(on, "fnc")).toMatchObject({ flag: true, snapshot: { detail: "Captura automática del PDF activa" } });
  });

  it("reports Cloudflare Access as protected or not configured", () => {
    expect(find(buildGroups(inputs()), "access")?.snapshot).toMatchObject({ state: "ok", detail: "protegido" });
    const off = find(buildGroups(inputs({ status: { state: "ok", data: { ...status, access: { enforced: false } } } })), "access");
    expect(off?.snapshot).toMatchObject({ state: "disabled", detail: "sin configurar" });
    expect(find(buildGroups(inputs({ status: { state: "pending" } })), "access")?.snapshot.state).toBe("pending");
    expect(find(buildGroups(inputs({ status: { state: "error" } })), "access")?.snapshot.state).toBe("unchecked");
  });

  it("falls back to the news view state when the feed answer is missing and the view failed", () => {
    const failed: Snapshot = { state: "error", error: { kind: "network", message: "x" }, retry };
    const groups = buildGroups(inputs({ news: { snapshot: failed, feeds: [], off: false } }));
    expect(find(groups, "portafolio")?.snapshot.state).toBe("error");
  });
});
