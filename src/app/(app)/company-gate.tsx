"use client";

import { hashKey, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { CompanyContext } from "@/components/shell/company-context";
import { Skeleton } from "@/components/ui/skeleton";
import type { MyCompanies } from "@/contracts/companies";
import { useMyCompanies } from "@/features/onboarding/companies-api";
import { setShownCompany } from "@/lib/company-header";
import { StoreHydrator } from "@/stores/store-hydrator";

const loading = <Skeleton role="status" aria-label="Cargando tu empresa" className="h-72 rounded-xl" />;

/** Everything cached while working in one company is keyed by it. */
function CompanyQueries({ companyId, children }: { companyId: string; children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { queryKeyHashFn: (key) => hashKey([companyId, ...key]) } } }));
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function Active({ data, refresh, children }: { data: MyCompanies; refresh: () => void; children: ReactNode }) {
  const company = data.companies.find((item) => item.id === data.activeCompanyId)!;
  // The cookie is shared by every tab: if another one switched company, this one must not keep writing as before.
  const [mounted] = useState(() => {
    setShownCompany(company.id);
    return company.id;
  });
  // TanStack only refetches when the tab is hidden and shown; two windows side by side only change focus.
  useEffect(() => {
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [refresh]);
  useEffect(() => {
    if (company.id !== mounted) window.location.reload();
  }, [company.id, mounted]);
  if (company.id !== mounted) return loading;

  return (
    <CompanyContext value={data}>
      <CompanyQueries companyId={company.id}>
        <StoreHydrator company={company} />
        {children}
      </CompanyQueries>
    </CompanyContext>
  );
}

/**
 * Every screen of the app works on the active company. No companies goes to the onboarding and companies
 * without an active one go to the picker. When the list cannot be read (offline, not registered, no database)
 * the screens render and show their own error.
 */
export function CompanyGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { data, isPending, refetch } = useMyCompanies();
  const refresh = useCallback(() => void refetch(), [refetch]);

  const redirectTo = !data || data.activeCompanyId ? null : data.companies.length > 0 ? "/empresas" : "/onboarding";
  useEffect(() => {
    if (redirectTo) router.replace(redirectTo);
  }, [redirectTo, router]);

  if (isPending || redirectTo) return loading;
  if (!data) {
    return (
      <>
        <StoreHydrator />
        {children}
      </>
    );
  }
  return (
    <Active data={data} refresh={refresh}>
      {children}
    </Active>
  );
}
