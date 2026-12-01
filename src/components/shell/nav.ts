import { BotMessageSquareIcon, CalculatorIcon, ArrowLeftRightIcon, HistoryIcon, NewspaperIcon, RadarIcon, SettingsIcon, TrendingUpIcon, UsersIcon, type LucideIcon } from "lucide-react";
import type { Role } from "@/core/access/role";

/** Name of the platform in the header and the browser tab. */
export const APP_NAME = "Smart Work Core";

/** The public landing page. The app itself lives under the (app) route group. */
export const HOME_HREF = "/";

/** The first page of the app. */
export const BRAND_HREF = "/mercado";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Roles that see the item; every role when absent. */
  roles?: readonly Role[];
}

export const NAV: readonly NavItem[] = [
  { href: BRAND_HREF, label: "Mercado", icon: TrendingUpIcon },
  { href: "/historial", label: "Historial", icon: HistoryIcon },
  { href: "/operaciones", label: "Operaciones", icon: ArrowLeftRightIcon },
  { href: "/precio", label: "Precio máximo", icon: CalculatorIcon },
  { href: "/competencia", label: "Competencia", icon: UsersIcon },
  { href: "/resumen", label: "Resumen", icon: RadarIcon },
  { href: "/noticias", label: "Noticias", icon: NewspaperIcon },
  { href: "/asistente", label: "Asistente", icon: BotMessageSquareIcon },
];

/** Lives in the sidebar footer. Only the Administrator configures the app (costs, contracts, sources). */
export const CONFIG_ITEM: NavItem = { href: "/configuracion", label: "Configuración", icon: SettingsIcon, roles: ["ADMIN"] };

export const canSee = (item: NavItem, role: Role) => !item.roles || item.roles.includes(role);

/** The items a role sees, in order. Hiding an item is only navigation: every route checks the role on the server. */
export const navFor = (role: Role) => ({ main: NAV.filter((item) => canSee(item, role)), footer: [CONFIG_ITEM].filter((item) => canSee(item, role)) });

export const isNavActive = (pathname: string, href: string) => pathname === href;

export const navTitle = (pathname: string) => [...NAV, CONFIG_ITEM].find((item) => isNavActive(pathname, item.href))?.label ?? APP_NAME;
