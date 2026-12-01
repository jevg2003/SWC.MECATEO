"use client";

import { HomeIcon, PanelLeftIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { CSSProperties, ReactNode } from "react";
import type { Role } from "@/core/access/role";
import { APP_NAME, BRAND_HREF, HOME_HREF, isNavActive, navFor, navTitle } from "./nav";
import { SwcSymbol } from "@/components/brand/swc-logo";
import { useActiveCompany } from "./company-context";
import { CompanySwitcher } from "./company-switcher";
import { UndoNoticeHost } from "@/components/events/undo-notice";
import { ThemeTogglerButton } from "@/components/animate-ui/components/buttons/theme-toggler";
import { AssistantSheet } from "@/features/asistente/assistant-sheet";
import { PageContextProvider, useRegisterPageContext } from "@/features/asistente/page-context";
import { Button } from "@/components/ui/button";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  useSidebar,
} from "@/components/ui/sidebar";

function Logo() {
  return (
    <Link href={BRAND_HREF} aria-label={`${APP_NAME}, mercado`} className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
      <SwcSymbol className="size-7 text-foreground" />
    </Link>
  );
}

/** Tells the side panel which screen it was opened from. */
function ScreenContext({ route, title }: { route: string; title: string }) {
  useRegisterPageContext({ route, title });
  return null;
}

function MobileTrigger() {
  const { toggleSidebar } = useSidebar();

  return (
    <Button variant="ghost" size="icon" className="md:hidden" onClick={toggleSidebar}>
      <PanelLeftIcon aria-hidden="true" />
      <span className="sr-only">Abrir navegación</span>
    </Button>
  );
}

interface Props {
  children: ReactNode;
  /** Role of the signed-in person: it decides which menu items show. */
  role: Role;
}

export function AppShell({ children, role }: Props) {
  const pathname = usePathname();
  const title = navTitle(pathname);
  const menu = navFor(role);
  const company = useActiveCompany();

  return (
    <PageContextProvider>
    <ScreenContext route={pathname} title={title} />
    <SidebarProvider
      defaultOpen={false}
      className="h-dvh [--header-height:50px]"
      style={{ "--sidebar-width-icon": "3rem" } as CSSProperties}
    >
      <Sidebar variant="inset" collapsible="icon" className="print:hidden">
        <SidebarHeader className="items-center justify-center py-3 in-data-[mobile=true]:items-start in-data-[mobile=true]:px-4">
          <Logo />
        </SidebarHeader>

        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {menu.main.map(({ href, label, icon: Icon }) => (
                  <SidebarMenuItem key={href}>
                    <SidebarMenuButton isActive={isNavActive(pathname, href)} tooltip={label} aria-label={label} render={<Link href={href} />}>
                      <Icon aria-hidden="true" />
                      <span className="group-data-[collapsible=icon]:sr-only">{label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter className="items-center justify-center py-3 in-data-[mobile=true]:items-start in-data-[mobile=true]:px-4">
          <CompanySwitcher />
          <SidebarMenu>
            {menu.footer.map(({ href, label, icon: Icon }) => (
              <SidebarMenuItem key={href}>
                <SidebarMenuButton isActive={isNavActive(pathname, href)} tooltip={label} aria-label={label} render={<Link href={href} />}>
                  <Icon aria-hidden="true" />
                  <span className="group-data-[collapsible=icon]:sr-only">{label}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
            <SidebarMenuItem>
              <SidebarMenuButton tooltip="Inicio" aria-label="Inicio" render={<Link href={HOME_HREF} />}>
                <HomeIcon aria-hidden="true" />
                <span className="group-data-[collapsible=icon]:sr-only">Inicio</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
          <ThemeTogglerButton variant="ghost" size="icon-sm" direction="ltr" modes={["light", "dark"]} aria-label="Cambiar tema" />
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="overflow-hidden border border-border shadow-none md:peer-data-[variant=inset]:shadow-none">
        <header className="print:hidden sticky top-0 z-10 flex h-(--header-height) w-full shrink-0 items-center gap-2 border-b border-border bg-background ps-3 pe-2">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <MobileTrigger />
            <Breadcrumb className="min-w-0">
              <BreadcrumbList className="flex-nowrap">
                <BreadcrumbItem className="hidden sm:inline-flex">
                  <BreadcrumbLink render={<Link href={BRAND_HREF} />}>{APP_NAME}</BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator className="hidden sm:block" />
                {company && (
                  <>
                    <BreadcrumbItem className="min-w-0">
                      <BreadcrumbLink className="truncate" render={<Link href="/empresas" />}>
                        {company.displayName}
                      </BreadcrumbLink>
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                  </>
                )}
                <BreadcrumbItem className="min-w-0">
                  <BreadcrumbPage className="truncate">{title}</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </div>
          {pathname !== "/asistente" && company && <AssistantSheet />}
        </header>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-x-hidden overflow-y-auto px-4 pt-4 pb-3 md:px-6 lg:overflow-y-hidden print:overflow-visible">
          {/* Below lg the wrapper grows with the page, or the footer lies on top of it; the chat keeps its own scroll. */}
          <div className={`flex flex-1 flex-col ${pathname === "/asistente" ? "min-h-0" : "lg:min-h-0"}`}>{children}</div>
          <footer className="shrink-0 text-xs text-muted-foreground print:hidden">
            <p>
              {APP_NAME}: herramienta independiente, sin aval de las entidades que publican los datos.{" "}
              <Link href="/configuracion?tab=acerca" className="underline underline-offset-4 outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
                Fuentes y límites
              </Link>
            </p>
          </footer>
        </div>
        <UndoNoticeHost />
      </SidebarInset>
    </SidebarProvider>
    </PageContextProvider>
  );
}
