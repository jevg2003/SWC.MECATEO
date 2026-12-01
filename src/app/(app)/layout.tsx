import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { PeriodoProvider } from "@/features/trm/periodo";
import { currentRole } from "@/server/current-role";
import { AppProviders } from "./app-providers";
import { CompanyGate } from "./company-gate";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const role = await currentRole();
  return (
    <AppProviders>
      <CompanyGate>
        <PeriodoProvider>
          <AppShell role={role}>{children}</AppShell>
        </PeriodoProvider>
      </CompanyGate>
    </AppProviders>
  );
}
