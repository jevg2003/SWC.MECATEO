"use client";

import { createContext, useContext } from "react";
import type { CompanySummary, MyCompanies } from "@/contracts/companies";

/** The person's companies and the active one, provided by the company gate. Null outside it or without a server. */
export const CompanyContext = createContext<MyCompanies | null>(null);

export const useCompanies = () => useContext(CompanyContext);

export function useActiveCompany(): CompanySummary | undefined {
  const data = useCompanies();
  return data?.companies.find((company) => company.id === data.activeCompanyId);
}
