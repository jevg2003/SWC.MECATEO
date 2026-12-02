import { ArrowLeftRightIcon, BellRingIcon, CalculatorIcon, SettingsIcon, TrendingUpIcon, UsersIcon, type LucideIcon } from "lucide-react";
import type { Role } from "@/core/access/role";

/** Name of the platform in the header and the browser tab. */
export const APP_NAME = "Smart Work Core";

/** The public landing page. The app itself lives under the (app) route group. */
export const HOME_HREF = "/";

/** The first page of the app: the question of every day is how much to pay today. */
export const BRAND_HREF = "/precio";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Roles that see the item; every role when absent. */
  roles?: readonly Role[];
}

export interface NavGroup {
  label: string;
  items: readonly NavItem[];
}

/** What to decide with, what to record, and what is happening around the business. */
export const NAV_GROUPS: readonly NavGroup[] = [
  {
    label: "Decidir",
    items: [
      { href: BRAND_HREF, label: "Precio máximo", icon: CalculatorIcon },
      { href: "/mercado", label: "Mercado", icon: TrendingUpIcon },
    ],
  },
  {
    label: "Registrar",
    items: [
      { href: "/operaciones", label: "Operaciones", icon: ArrowLeftRightIcon },
      { href: "/competencia", label: "Competencia", icon: UsersIcon },
    ],
  },
  { label: "Entorno", items: [{ href: "/entorno", label: "Avisos y noticias", icon: BellRingIcon }] },
];

export const NAV: readonly NavItem[] = NAV_GROUPS.flatMap((group) => group.items);

/** Lives in the sidebar footer. Only the Administrator configures the app (costs, contracts, sources). */
export const CONFIG_ITEM: NavItem = { href: "/configuracion", label: "Configuración", icon: SettingsIcon, roles: ["ADMIN"] };

export const canSee = (item: NavItem, role: Role) => !item.roles || item.roles.includes(role);

/** The groups a role sees, in order, and the footer items. Hiding an item is only navigation: every route checks the role on the server. */
export const navFor = (role: Role) => ({
  groups: NAV_GROUPS.map((group) => ({ ...group, items: group.items.filter((item) => canSee(item, role)) })).filter((group) => group.items.length > 0),
  footer: [CONFIG_ITEM].filter((item) => canSee(item, role)),
});

export const isNavActive = (pathname: string, href: string) => pathname === href;

export const navTitle = (pathname: string) => [...NAV, CONFIG_ITEM].find((item) => isNavActive(pathname, item.href))?.label ?? APP_NAME;
