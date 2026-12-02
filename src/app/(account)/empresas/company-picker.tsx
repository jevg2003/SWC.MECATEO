"use client";

import { useMutation } from "@tanstack/react-query";
import { PlusIcon, UploadIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Badge } from "@/components/reui/badge";
import { CompanyAvatar } from "@/components/shell/company-avatar";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";
import type { CompanySummary } from "@/contracts/companies";
import { LEGACY_COMPANIES_KEY, LEGACY_IMPORTED_KEY, legacyCompanies } from "@/core/company/legacy";
import type { CreateCompanyInput } from "@/core/company/profile";
import { createCompanyRequest, openApp, switchCompany, useMyCompanies } from "@/features/onboarding/companies-api";

/** Secondary line of a row: the city when known, otherwise the activity. */
const detailOf = (company: CompanySummary) => company.city || company.activity;

/** What this browser still has from before companies lived on the server. */
function pendingImport(): CreateCompanyInput[] {
  try {
    return localStorage.getItem(LEGACY_IMPORTED_KEY) ? [] : legacyCompanies(localStorage.getItem(LEGACY_COMPANIES_KEY));
  } catch {
    return [];
  }
}

export function CompanyPicker() {
  const router = useRouter();
  const { data, error } = useMyCompanies();
  const [legacy, setLegacy] = useState<CreateCompanyInput[]>([]);
  const open = useMutation({ mutationFn: switchCompany });
  const bring = useMutation({
    mutationFn: async (inputs: CreateCompanyInput[]) => {
      // One by one, forgetting each as it is created, so a retry after a failure does not duplicate.
      for (const [index, input] of inputs.entries()) {
        await createCompanyRequest(input);
        setLegacy(inputs.slice(index + 1));
      }
      localStorage.setItem(LEGACY_IMPORTED_KEY, "1");
    },
    onSuccess: openApp,
  });

  // After mount: the server render has no localStorage.
  useEffect(() => {
    queueMicrotask(() => setLegacy(pendingImport()));
  }, []);

  const empty = data !== undefined && data.companies.length === 0;
  const toOnboarding = empty && data.canCreate && legacy.length === 0;
  useEffect(() => {
    if (toOnboarding) router.replace("/onboarding");
  }, [toOnboarding, router]);

  const failure = error ?? open.error ?? bring.error;
  if (!data && !error) return <Skeleton role="status" aria-label="Cargando tus empresas" className="h-72 rounded-xl" />;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">Sus empresas</h1>
        <p className="text-sm text-muted-foreground">
          {empty && !data.canCreate ? "Todavía no pertenece a ninguna empresa. Pida el acceso al operador de la plataforma." : "Elija una para ver su mercado."}
        </p>
      </div>

      {failure && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{failure.message}</AlertDescription>
        </Alert>
      )}

      {data && data.companies.length > 0 && (
        <ItemGroup aria-label="Empresas" className="gap-2">
          {data.companies.map((company) => (
            <Item key={company.id} variant="outline" size="xs" role="listitem" className="relative transition-colors hover:bg-muted/50 has-focus-visible:ring-2 has-focus-visible:ring-ring/50">
              <ItemMedia>
                <CompanyAvatar name={company.displayName} />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>
                  <button
                    type="button"
                    aria-label={`Abrir ${company.displayName}`}
                    disabled={open.isPending}
                    onClick={() => open.mutate(company.id)}
                    className="text-left outline-none after:absolute after:inset-0 after:content-['']"
                  >
                    {company.displayName}
                  </button>
                </ItemTitle>
                <ItemDescription className="line-clamp-1">{detailOf(company)}</ItemDescription>
              </ItemContent>
              <ItemActions>{company.id === data.activeCompanyId && <Badge variant="info-light">Activa</Badge>}</ItemActions>
            </Item>
          ))}
        </ItemGroup>
      )}

      {data?.canCreate && (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => router.push("/onboarding?nueva=1")}>
            <PlusIcon aria-hidden="true" />
            Crear nueva empresa
          </Button>
          {legacy.length > 0 && (
            <Button variant="outline" disabled={bring.isPending} onClick={() => bring.mutate(legacy)}>
              <UploadIcon aria-hidden="true" />
              {bring.isPending ? "Trayendo…" : `Traer mis empresas de este navegador (${legacy.length})`}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
