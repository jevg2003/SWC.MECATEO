import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "../db/client";
import { parseEnv } from "../env";
import { defineEndpoint } from "../http/define-endpoint";
import { testActor, testUser } from "../test-users";
import { applyProposalEndpoint, rejectProposalEndpoint } from "./endpoints";
import { applyProposal, createProposal, rejectProposal, type ApplyDeps } from "./proposals";
import * as repo from "./repository";

vi.mock("./repository", () => ({
  insertProposal: vi.fn(),
  countSince: vi.fn(),
  pendingOf: vi.fn(),
  lockProposal: vi.fn(),
  markDecided: vi.fn(),
  competitorNames: vi.fn(),
}));
// The endpoints open a transaction through the real client: hand them a fake one.
vi.mock("../db/client", () => ({
  getPool: () => ({}),
  getDb: () => ({}),
  inTransaction: (_pool: unknown, fn: (tx: { db: unknown }) => unknown) => fn({ db: {} }),
}));

const db = {} as Db;
const NOW = new Date("2026-12-01T22:00:00Z");
const ID = "00000000-0000-4000-8000-0000000000aa";
const evidence = { source: "message", quote: "compré 10 cargas a 2.000.000 a Finca Prueba" } as const;
const purchase = { fecha: "2026-11-03", tipo_operacion: "COMPRA", tipo_cafe: "pergamino_seco", cantidad: "10", unidad: "CARGA", precio_unitario: "2000000", moneda: "COP", unidad_precio: "CARGA", contraparte: "Finca Prueba" };
const costs = { costs: { concepts: [], marginPct: "5" } };
const contract = { contract: { name: "C", coffeeType: "pergamino_seco", formula: { variant: "NAT_FIXED_PRICE", fixedPrice: "2000000" }, pasilla: "ZERO", pasillaOwnPriceCopKg: null, active: false, isReference: false } };

const user = testActor("u@x.co", "USER");
const admin = testActor("a@x.co", "ADMIN");
const row = (kind: string, payload: unknown, status = "pending") => ({ id: ID, companyId: user.companyId, kind, payload, evidence, status, proposedBy: "u@x.co", decidedBy: null, decidedAt: null, createdAt: NOW }) as never;

const deps = (): ApplyDeps => ({
  createOperation: vi.fn(async () => ({ id: 7, warnings: [] })) as never,
  addPrice: vi.fn(async () => ({ id: "p" })) as never,
  saveContract: vi.fn(async () => ({ contractId: ID, version: 1 })) as never,
  saveCosts: vi.fn(async () => ({ version: 1 })) as never,
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(repo.countSince).mockResolvedValue(0);
  vi.mocked(repo.competitorNames).mockResolvedValue(new Map());
  vi.mocked(repo.insertProposal).mockResolvedValue(ID);
});

describe("createProposal", () => {
  it("stores the validated payload as pending and writes no business data", async () => {
    const created = await createProposal(db, user, { kind: "operation", payload: purchase, evidence }, NOW);
    expect(created.id).toBe(ID);
    expect(vi.mocked(repo.insertProposal).mock.calls[0]![1]).toMatchObject({ companyId: user.companyId, kind: "operation", proposedBy: "u@x.co", evidence });
    expect(created.rows).toContainEqual({ label: "Contraparte", value: "Finca Prueba" });
  });

  it("refuses a payload the manual form would refuse, and nothing is stored", async () => {
    await expect(createProposal(db, user, { kind: "operation", payload: { ...purchase, tipo_operacion: "VENTA" }, evidence }, NOW)).rejects.toThrow(/tipo_venta/);
    expect(repo.insertProposal).not.toHaveBeenCalled();
  });

  it("refuses an unknown extra field, like the strict form", async () => {
    await expect(createProposal(db, user, { kind: "operation", payload: { ...purchase, extra: "x" }, evidence }, NOW)).rejects.toThrow();
  });

  it("limits to 10 per person and hour", async () => {
    vi.mocked(repo.countSince).mockResolvedValue(10);
    await expect(createProposal(db, user, { kind: "operation", payload: purchase, evidence }, NOW)).rejects.toThrow(/10 propuestas/);
    expect(vi.mocked(repo.countSince).mock.calls[0]![3]).toEqual(new Date(NOW.getTime() - 3_600_000));
  });

  it("contract and costs are for the Administrator only", async () => {
    await expect(createProposal(db, user, { kind: "costs", payload: costs, evidence }, NOW)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(createProposal(db, admin, { kind: "costs", payload: costs, evidence }, NOW)).resolves.toMatchObject({ id: ID });
    await expect(createProposal(db, admin, { kind: "contract", payload: contract, evidence }, NOW)).resolves.toMatchObject({ id: ID });
  });
});

describe("applyProposal", () => {
  it("re-validates and calls the same function as the manual flow, with the current actor", async () => {
    const calls = deps();
    vi.mocked(repo.lockProposal).mockResolvedValue(row("operation", purchase));
    await expect(applyProposal(db, user, ID, NOW, calls)).resolves.toEqual({ id: ID, status: "applied" });
    expect(calls.createOperation).toHaveBeenCalledWith(db, expect.objectContaining({ contraparte: "Finca Prueba", cantidad: "10" }), user);
    expect(repo.markDecided).toHaveBeenCalledWith(db, ID, "applied", "u@x.co", NOW);
  });

  it("dispatches each kind to its own function", async () => {
    const calls = deps();
    vi.mocked(repo.lockProposal).mockResolvedValueOnce(row("contract", contract)).mockResolvedValueOnce(row("costs", costs));
    await applyProposal(db, admin, ID, NOW, calls);
    await applyProposal(db, admin, ID, NOW, calls);
    expect(calls.saveContract).toHaveBeenCalledWith(db, admin.companyId, expect.objectContaining({ contract: expect.objectContaining({ name: "C" }) }), "a@x.co", NOW);
    expect(calls.saveCosts).toHaveBeenCalledWith(db, admin.companyId, costs.costs, "a@x.co", NOW);
  });

  it("an applied or rejected proposal cannot be applied again", async () => {
    const calls = deps();
    for (const status of ["applied", "rejected"]) {
      vi.mocked(repo.lockProposal).mockResolvedValue(row("operation", purchase, status));
      await expect(applyProposal(db, user, ID, NOW, calls)).rejects.toMatchObject({ code: "CONFLICT" });
    }
    expect(calls.createOperation).not.toHaveBeenCalled();
    expect(repo.markDecided).not.toHaveBeenCalled();
  });

  it("another company's proposal does not exist for the person (the lookup is by company)", async () => {
    vi.mocked(repo.lockProposal).mockResolvedValue(undefined);
    await expect(applyProposal(db, user, ID, NOW, deps())).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(repo.lockProposal).toHaveBeenCalledWith(db, user.companyId, ID);
  });

  it("a User cannot decide a contract or costs proposal, applying or rejecting", async () => {
    const calls = deps();
    vi.mocked(repo.lockProposal).mockResolvedValue(row("costs", costs));
    await expect(applyProposal(db, user, ID, NOW, calls)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(rejectProposal(db, user, ID, NOW)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(calls.saveCosts).not.toHaveBeenCalled();
    expect(repo.markDecided).not.toHaveBeenCalled();
  });

  it("a stored payload that is no longer valid is a conflict and stays pending", async () => {
    const calls = deps();
    vi.mocked(repo.lockProposal).mockResolvedValue(row("operation", { ...purchase, cantidad: "0" }));
    await expect(applyProposal(db, user, ID, NOW, calls)).rejects.toThrow(/cantidad/);
    expect(calls.createOperation).not.toHaveBeenCalled();
    expect(repo.markDecided).not.toHaveBeenCalled();
  });

  it("when the manual function fails (duplicate, permission) the proposal is not marked applied", async () => {
    const calls = deps();
    vi.mocked(calls.createOperation).mockRejectedValue(new Error("duplicate"));
    vi.mocked(repo.lockProposal).mockResolvedValue(row("operation", purchase));
    await expect(applyProposal(db, user, ID, NOW, calls)).rejects.toThrow("duplicate");
    expect(repo.markDecided).not.toHaveBeenCalled();
  });
});

describe("rejectProposal", () => {
  it("marks it rejected and changes no business data", async () => {
    vi.mocked(repo.lockProposal).mockResolvedValue(row("operation", purchase));
    await expect(rejectProposal(db, user, ID, NOW)).resolves.toEqual({ id: ID, status: "rejected" });
    expect(repo.markDecided).toHaveBeenCalledWith(db, ID, "rejected", "u@x.co", NOW);
  });
});

describe("endpoints", () => {
  const env = parseEnv({ NODE_ENV: "test", DATABASE_URL: "postgres://localhost/x", APP_ORIGIN: "https://swc.example.co" });
  const post = (spec: unknown, body: unknown, role: "ADMIN" | "USER" = "USER") =>
    defineEndpoint(spec as never, { env, findUserByEmail: async () => testUser("u@x.co", role) })(
      new Request("https://swc.example.co/api/proposals/apply", {
        method: "POST",
        headers: { "sec-fetch-site": "same-origin", "content-type": "application/json", "x-access-email": "u@x.co" },
        body: JSON.stringify(body),
      }),
    );

  it("apply answers 400 for a bad id, 404 for a missing proposal and 403 for a User on costs", async () => {
    expect((await post(applyProposalEndpoint, { id: "x" })).status).toBe(400);
    vi.mocked(repo.lockProposal).mockResolvedValue(undefined);
    expect((await post(applyProposalEndpoint, { id: ID })).status).toBe(404);
    vi.mocked(repo.lockProposal).mockResolvedValue(row("costs", costs));
    expect((await post(applyProposalEndpoint, { id: ID })).status).toBe(403);
    expect((await post(rejectProposalEndpoint, { id: ID })).status).toBe(403);
  });

  it("a second apply of a decided proposal answers 409", async () => {
    vi.mocked(repo.lockProposal).mockResolvedValue(row("operation", purchase, "applied"));
    expect((await post(applyProposalEndpoint, { id: ID })).status).toBe(409);
  });

  it("reject of a pending proposal answers 200 with the new status", async () => {
    vi.mocked(repo.lockProposal).mockResolvedValue(row("operation", purchase));
    const response = await post(rejectProposalEndpoint, { id: ID });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ id: ID, status: "rejected" });
  });
});
