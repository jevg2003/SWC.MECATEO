"use client";

import { ChevronsUpDownIcon } from "lucide-react";
import Link from "next/link";
import { CompanyAvatar } from "./company-avatar";
import { useActiveCompany, useCompanies } from "./company-context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar";
import { switchCompany } from "@/features/onboarding/companies-api";
import { notifyError } from "@/lib/notify";

/** Sidebar footer: the active company with a menu to switch to another one, create one or see all of them. */
export function CompanySwitcher() {
  const { isMobile } = useSidebar();
  const active = useActiveCompany();
  const data = useCompanies();
  if (!data || !active) return null;
  const others = data.companies.filter((company) => company.id !== active.id);

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger render={<SidebarMenuButton tooltip={active.displayName} size="lg" className="data-popup-open:bg-sidebar-accent" />}>
            <CompanyAvatar name={active.displayName} size="sm" />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{active.displayName}</span>
            <ChevronsUpDownIcon aria-hidden="true" className="ml-auto" />
          </DropdownMenuTrigger>
          <DropdownMenuContent side={isMobile ? "bottom" : "right"} align="end" className="min-w-56">
            {others.length > 0 && (
              <>
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Cambiar de empresa</DropdownMenuLabel>
                  {others.map((company) => (
                    <DropdownMenuItem key={company.id} onClick={() => void switchCompany(company.id).catch((error: Error) => notifyError(error.message))}>
                      <CompanyAvatar name={company.displayName} size="sm" />
                      <span className="truncate">{company.displayName}</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
              </>
            )}
            {data.canCreate && <DropdownMenuItem render={<Link href="/onboarding?nueva=1" />}>Nueva empresa</DropdownMenuItem>}
            <DropdownMenuItem render={<Link href="/empresas" />}>Ver todas las empresas</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
