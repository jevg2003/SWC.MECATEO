// Shared by the operation tests: people, requests and files through the public HTTP interface.
import { desc, like } from "drizzle-orm";
import { COLUMNS, type Column } from "@/core/operations/import-row";
import type { TxContext } from "../db/client";
import { auditLog } from "../db/schema";
import type { Role } from "../context";
import { initialCompanyId } from "../db/test-db";
import { parseEnv } from "../env";
import { testUser } from "../test-users";
import { defineEndpoint, type EndpointDeps } from "../http/define-endpoint";
import { operationEndpoints } from "./endpoints";

const ORIGIN = "https://swc.example.co";
export const ADMIN = "admin@ops.co";
export const USER = "user@ops.co";
export const OTHER = "other@ops.co";

const roles: Record<string, Role> = { [ADMIN]: "ADMIN", [USER]: "USER", [OTHER]: "USER" };
const env = parseEnv({ NODE_ENV: "test", DATABASE_URL: "postgres://localhost/x", APP_ORIGIN: ORIGIN });

/** The three people, all members of the initial company. */
const depsFor = (tx: TxContext): EndpointDeps => ({
  env,
  findUserByEmail: async (email) => (roles[email] ? testUser(email, roles[email], { companyId: await initialCompanyId(tx.db) }) : null),
});

/** Every endpoint of the feature, running inside the transaction of one test. */
export function api(tx: TxContext) {
  const endpoints = operationEndpoints((work) => work(tx.db));
  const deps = depsFor(tx);
  const call = async (spec: unknown, email: string, init: { method?: string; body?: BodyInit; headers?: Record<string, string>; url?: string } = {}) => {
    const headers: Record<string, string> = { "x-access-email": email, ...(init.headers ?? { "sec-fetch-site": "same-origin" }) };
    if (typeof init.body === "string") headers["content-type"] = "application/json";
    const request = new Request(`${ORIGIN}/api/operations${init.url ?? ""}`, { method: init.method ?? "POST", headers, body: init.body });
    const response = await defineEndpoint(spec as typeof endpoints.void, deps)(request);
    // Test helper: each assertion states the shape it expects.
    return { status: response.status, body: (await response.json()) as any }; // eslint-disable-line @typescript-eslint/no-explicit-any
  };
  return {
    comparison: (email: string, query = "") => call(endpoints.comparison, email, { method: "GET", url: `?${query}` }),
    list: (email: string) => call(endpoints.list, email, { method: "GET" }),
    create: (email: string, input: object) => call(endpoints.create, email, { body: JSON.stringify(input) }),
    update: (email: string, input: object) => call(endpoints.update, email, { method: "PATCH", body: JSON.stringify(input) }),
    void: (email: string, id: number, reason: string) => call(endpoints.void, email, { body: JSON.stringify({ id, reason }) }),
    upload: (email: string, file: File, headers?: Record<string, string>) => {
      const body = new FormData();
      body.set("file", file);
      return call(endpoints.preview, email, { body, headers });
    },
    confirm: (email: string, batchId: string) => call(endpoints.confirm, email, { body: JSON.stringify({ batchId }) }),
  };
}

export const auditOf = (tx: TxContext) => tx.db.select().from(auditLog).where(like(auditLog.entity, "operation:%")).orderBy(desc(auditLog.id));

export const purchase = {
  fecha: "2026-11-03",
  tipo_operacion: "COMPRA",
  tipo_cafe: "pergamino_seco",
  cantidad: "10",
  unidad: "CARGA",
  precio_unitario: "2000000",
  moneda: "COP",
  unidad_precio: "CARGA",
  contraparte: "Finca Prueba Ops",
};

export type SheetRow = Partial<Record<Column, string>>;

export const csvFile = (rows: SheetRow[], name = "compras.csv") =>
  new File([[COLUMNS.join(";"), ...rows.map((row) => COLUMNS.map((column) => row[column] ?? "").join(";"))].join("\r\n") + "\r\n"], name);
