"use client";

import { useQuery } from "@tanstack/react-query";
import { createCompanyOutput, myCompaniesOutput, type CreateCompanyInput, type MyCompanies } from "@/contracts/companies";
import { errorBodySchema } from "@/contracts/shared/errors";

async function fetchJson<T>(url: string, parse: (json: unknown) => T, body?: unknown): Promise<T> {
  const response = await fetch(url, {
    method: body === undefined ? "GET" : "POST",
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = errorBodySchema.safeParse(json);
    throw new Error(error.success ? error.data.message : "Error interno");
  }
  return parse(json);
}

export const fetchMyCompanies = (): Promise<MyCompanies> => fetchJson("/api/companies", (json) => myCompaniesOutput.parse(json));
export const createCompanyRequest = (input: CreateCompanyInput) => fetchJson("/api/companies", (json) => createCompanyOutput.parse(json), input);
const activate = (companyId: string) => fetchJson("/api/companies/active", (json) => createCompanyOutput.parse(json), { companyId });

export const useMyCompanies = () => useQuery({ queryKey: ["companies"], queryFn: fetchMyCompanies, retry: false });

/** A full page load: the server role, the persisted stores and every query cache start again for the new company. */
export const openApp = () => window.location.assign("/mercado");

export async function switchCompany(companyId: string): Promise<void> {
  await activate(companyId);
  openApp();
}
