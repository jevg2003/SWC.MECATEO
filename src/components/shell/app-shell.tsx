"use client";

import { HomeIcon, MenuIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { CSSProperties, ReactNode } from "react";
import type { Role } from "@/core/access/role";
import { APP_NAME, BRAND_HREF, HOME_HREF, isNavActive, navFor, navTitle } from "./nav";
import { useAlertsStore } from "@/stores/alerts.store";
import { SwcSymbol } from "@/components/brand/swc-logo";
import { useActiveCompany } from "./company-context";
import { CompanySwitcher } from "./company-switcher";
import { UndoNoticeHost } from "@/components/events/undo-notice";
import { ThemeTogglerButton } from "@/components/animate-ui/components/buttons/theme-toggler";
import { AssistantSheet } from "@/features/asistente/assistant-sheet";
import { HelpMenu } from "@/features/tutorial/help-menu";
import { TutorialProvider } from "@/features/tutorial/tutorial-provider";
import { WelcomeCard } from "@/features/tutorial/welcome-card";
import { PageContextProvider, useRegisterPageContext } from "@/features/asistente/page-context";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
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
  SidebarGroupLabel,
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
    <Link
      href={BRAND_HREF}
      aria-label={`${APP_NAME}, mercado`}
      className="flex items-center gap-2.5 rounded-md px-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <SwcSymbol className="size-7 shrink-0 text-foreground" />
      <span className="text-sm font-semibold group-data-[collapsible=icon]:sr-only">{APP_NAME}</span>
    </Link>
  );
}

const ENTORNO_HREF = "/entorno";

const ROLE_LABEL: Record<Role, string> = { ADMIN: "Administrador", USER: "Usuario" };

/** Menu rows of the design: 40 px tall, 8 px radius, active row tinted and semibold. */
const NAV_ITEM = "h-10 gap-2.5 px-2.5 data-active:font-semibold [&_svg]:size-[18px]";

/** Tells the side panel which screen it was opened from. */
function ScreenContext({ route, title }: { route: string; title: string }) {
  useRegisterPageContext({ route, title });
  return null;
}

function MobileTrigger() {
  const { toggleSidebar } = useSidebar();

  return (
    <Button variant="ghost" size="icon" className="size-11 md:hidden" onClick={toggleSidebar}>
      <MenuIcon aria-hidden="true" />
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
  const newAvisos = useAlertsStore((state) => state.alerts.filter((alert) => alert.state === "new").length);

  return (
    <PageContextProvider>
    <TutorialProvider isAdmin={role === "ADMIN"} companyId={company?.id ?? null}>
    <ScreenContext route={pathname} title={title} />
    <SidebarProvider
      defaultOpen
      className="h-dvh [--header-height:52px]"
      style={{ "--sidebar-width-icon": "3rem" } as CSSProperties}
    >
      <Sidebar variant="sidebar" collapsible="icon" className="print:hidden">
        <SidebarHeader className="gap-3 px-3 pt-3.5 pb-2">
          <Logo />
          <div data-tour="shell.empresa">
            <CompanySwitcher />
          </div>
        </SidebarHeader>

        <SidebarContent data-tour="shell.menu">
          {menu.groups.map((group) => (
            <SidebarGroup key={group.label} className="py-1">
              <SidebarGroupLabel className="h-6 text-xs font-medium tracking-[0.04em] uppercase">{group.label}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {group.items.map(({ href, label, icon: Icon }) => (
                    <SidebarMenuItem key={href}>
                      <SidebarMenuButton isActive={isNavActive(pathname, href)} tooltip={label} aria-label={href === ENTORNO_HREF && newAvisos > 0 ? `${label}, ${newAvisos} avisos nuevos` : label} className={NAV_ITEM} render={<Link href={href} />}>
                        <Icon aria-hidden="true" />
                        <span className="group-data-[collapsible=icon]:sr-only">{label}</span>
                        {href === ENTORNO_HREF && newAvisos > 0 && (
                          <span aria-hidden="true" className="ml-auto min-w-5 rounded-full bg-destructive px-1.5 text-center text-xs font-medium text-solid-foreground group-data-[collapsible=icon]:hidden">
                            {newAvisos}
                          </span>
                        )}
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>

        <SidebarFooter className="gap-1 border-t border-sidebar-border px-3 py-2.5">
          <SidebarMenu>
            {menu.footer.map(({ href, label, icon: Icon }) => (
              <SidebarMenuItem key={href}>
                <SidebarMenuButton isActive={isNavActive(pathname, href)} tooltip={label} aria-label={label} className={NAV_ITEM} render={<Link href={href} />}>
                  <Icon aria-hidden="true" />
                  <span className="group-data-[collapsible=icon]:sr-only">{label}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
            <SidebarMenuItem>
              <SidebarMenuButton tooltip="Inicio" aria-label="Inicio" className={NAV_ITEM} render={<Link href={HOME_HREF} />}>
                <HomeIcon aria-hidden="true" />
                <span className="group-data-[collapsible=icon]:sr-only">Inicio</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
          <div className="flex items-center justify-between gap-2 px-2.5 pt-1 text-xs text-muted-foreground group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
            <span className="group-data-[collapsible=icon]:sr-only">{ROLE_LABEL[role]}</span>
            <ThemeTogglerButton variant="outline" size="icon-sm" direction="ltr" modes={["light", "dark"]} aria-label="Cambiar tema" />
          </div>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="overflow-hidden">
        <header className="print:hidden sticky top-0 z-10 flex h-(--header-height) w-full shrink-0 items-center gap-2 border-b border-border bg-card ps-2 pe-3 md:px-7">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <MobileTrigger />
            <Breadcrumb className="min-w-0">
              <BreadcrumbList className="flex-nowrap text-[13px]">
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
          {company && (
            <div className="flex items-center gap-2">
              <HelpMenu isAdmin={role === "ADMIN"} />
              <AssistantSheet isAdmin={role === "ADMIN"} />
            </div>
          )}
        </header>

        <div className={cn("flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-x-hidden overflow-y-auto px-4 pt-4 pb-6 md:px-7 md:pt-6 md:pb-10 print:overflow-visible")}>
          <div className="flex flex-1 flex-col">{children}</div>
          <footer className="shrink-0 text-xs text-muted-foreground print:hidden">
            <p>
              {APP_NAME}: herramienta independiente, sin aval de las entidades que publican los datos.{" "}
              {role === "ADMIN" ? (
                <Link href="/configuracion?tab=acerca" className="underline underline-offset-4 outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
                  Fuentes y límites
                </Link>
              ) : (
                "Las fuentes de cada dato se muestran junto a él."
              )}
            </p>
          </footer>
        </div>
        <UndoNoticeHost />
        {company && <WelcomeCard companyId={company.id} />}
      </SidebarInset>
    </SidebarProvider>
    </TutorialProvider>
    </PageContextProvider>
  );
}
