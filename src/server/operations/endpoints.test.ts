import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { operation, trmRate } from "../db/schema";
import { hasTestDb, useTestDb } from "../db/test-db";
import { ADMIN, OTHER, USER, api, auditOf, purchase } from "./test-kit";

describe.skipIf(!hasTestDb)("purchases and sales (F3-1)", () => {
  const db = useTestDb();

  it("saves a purchase that shows in the list with its original unit and kilograms, and audits it", () =>
    db.rollback(async (tx) => {
      const ops = api(tx);
      const created = await ops.create(USER, purchase);
      expect(created).toMatchObject({ status: 200, body: { warnings: [{ column: "factor_rendimiento" }] } });

      const mine = async (email: string) => (await ops.list(email)).body.items.find((i: { id: number }) => i.id === created.body.id);
      expect(await mine(OTHER)).toMatchObject({
        quantity: "10",
        unit: "CARGA",
        kg: "1250",
        fr: "94",
        frSource: "base",
        yieldVersion: expect.any(Number),
        counterparty: "Finca Prueba Ops",
        createdBy: USER,
        voidedAt: null,
        canEdit: false,
      });
      expect((await mine(USER)).canEdit).toBe(true);
      expect((await mine(ADMIN)).canEdit).toBe(true);
      expect((await auditOf(tx))[0]).toMatchObject({ actor: USER, action: "operation.create", entity: `operation:${created.body.id}` });
    }));

  it("takes the TRM in force for an international sale without one, and warns", () =>
    db.rollback(async (tx) => {
      await tx.db.delete(trmRate);
      const sale = { ...purchase, tipo_operacion: "VENTA", tipo_venta: "INTERNACIONAL", bolsa_usc_lb: "250", diferencial_usc_lb: "-5" };
      expect((await api(tx).create(USER, sale)).body.message).toContain("No hay TRM vigente");

      await tx.db.insert(trmRate).values({ validFrom: "2026-11-01", validTo: "2026-11-05", value: "4100.50" });
      const created = await api(tx).create(USER, sale);
      expect(created.body.warnings.map((w: { column: string }) => w.column)).toContain("trm");
      const [row] = await tx.db.select().from(operation).where(eq(operation.id, created.body.id));
      expect(row).toMatchObject({ trm: "4100.50", kcUscLb: "250", differentialUscLb: "-5", saleType: "INTERNACIONAL" });
    }));

  it("refuses unknown coffee types, the sack for pergamino, future dates and duplicates", () =>
    db.rollback(async (tx) => {
      const ops = api(tx);
      const refusal = async (change: object) => {
        const res = await ops.create(USER, { ...purchase, ...change });
        expect(res.status).toBe(409);
        return res.body.message as string;
      };
      expect(await refusal({ tipo_cafe: "no_existe" })).toContain("tipo_cafe");
      expect(await refusal({ unidad: "SACO_70" })).toContain("solo aplica a excelso");
      expect(await refusal({ fecha: "2999-01-01" })).toContain("futura");

      const first = await ops.create(USER, purchase);
      expect(await refusal({ contraparte: "  finca   prueba ÓPS " })).toBe(`operación existente #${first.body.id}`);
    }));

  it("lets a USER edit their own and answers 403 on another's edit or void", () =>
    db.rollback(async (tx) => {
      const ops = api(tx);
      const { body } = await ops.create(USER, purchase);

      expect((await ops.update(OTHER, { ...purchase, id: body.id, cantidad: "2" })).status).toBe(403);
      expect((await ops.void(OTHER, body.id, "no es mía")).status).toBe(403);
      const [untouched] = await tx.db.select().from(operation).where(eq(operation.id, body.id));
      expect(untouched).toMatchObject({ quantity: "10", voidedAt: null });

      expect((await ops.update(USER, { ...purchase, id: body.id, cantidad: "2" })).status).toBe(200);
      const [edited] = await tx.db.select().from(operation).where(eq(operation.id, body.id));
      expect(edited).toMatchObject({ quantity: "2", kg: "250", createdBy: USER });
      const [audit] = await auditOf(tx);
      expect(audit).toMatchObject({ actor: USER, action: "operation.update", before: { quantity: "10" }, after: { quantity: "2" } });
    }));

  it("voids logically with a reason, which frees the duplicate key; a voided one cannot change", () =>
    db.rollback(async (tx) => {
      const ops = api(tx);
      const { body } = await ops.create(USER, purchase);
      expect((await ops.void(USER, body.id, "  ")).status).toBe(400);

      expect((await ops.void(ADMIN, body.id, "Factura anulada")).status).toBe(200);
      const [row] = await tx.db.select().from(operation).where(eq(operation.id, body.id));
      expect(row).toMatchObject({ voidedBy: ADMIN, voidReason: "Factura anulada", voidedAt: expect.any(Date) });
      expect((await auditOf(tx))[0]).toMatchObject({ actor: ADMIN, action: "operation.void", after: { voidReason: "Factura anulada" } });

      expect((await ops.void(USER, body.id, "otra vez")).status).toBe(409);
      expect((await ops.update(USER, { ...purchase, id: body.id })).status).toBe(409);
      expect((await ops.create(USER, purchase)).status).toBe(200);
      expect((await ops.void(ADMIN, 999_999_999, "x")).status).toBe(404);
    }));
});
