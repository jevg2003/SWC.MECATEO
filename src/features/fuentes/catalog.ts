import type { SourceFlagName } from "@/infrastructure/flags";
import { NEWS_FEEDS } from "@/infrastructure/sources/rss/feeds";

export type AccessMethod = "browser" | "server";

export interface SourceCatalogEntry {
  id: string;
  name: string;
  organization: string;
  url: string;
  license: string;
  attribution: string;
  access: AccessMethod;
  /** How often the origin publishes new data, in plain Spanish. */
  frequency: string;
  /** Name of the server flag that can switch the source off, when there is one. */
  flag?: SourceFlagName;
}

const DATOS = "datos.gov.co";
const CC_SA = "CC BY-SA 4.0";

export const ACCESS_LABELS: Record<AccessMethod, string> = {
  browser: "Navegador",
  server: "Proxy del servidor",
};

/** Static facts about every source. Live health is added from the cached queries. */
export const CATALOG = {
  trm: {
    id: "trm",
    name: "TRM",
    organization: "Superintendencia Financiera de Colombia",
    url: "https://www.datos.gov.co/resource/32sa-8pi3.json",
    license: CC_SA,
    attribution: `Superintendencia Financiera de Colombia vía ${DATOS}`,
    access: "browser",
    frequency: "Diaria (días hábiles)",
  },
  fnc: {
    id: "fnc",
    name: "Precio interno y contrato C (FNC)",
    organization: "Federación Nacional de Cafeteros de Colombia",
    url: "https://federaciondecafeteros.org/public/",
    license: "Solo uso personal sin autorización escrita; se ingresa a mano (DEC-06)",
    attribution: "Federación Nacional de Cafeteros de Colombia",
    access: "server",
    frequency: "Diaria (días hábiles)",
    flag: "fncPdf",
  },
  googleNews: {
    id: "google-news",
    name: "Google News",
    organization: "Google",
    url: "https://news.google.com/",
    license: "Uso personal y no comercial (inactiva por defecto)",
    attribution: "Google News (solo titular, medio, fecha y enlace)",
    access: "server",
    frequency: "Continua",
    flag: "googleNews",
  },
  access: {
    id: "access",
    name: "Cloudflare Access",
    organization: "Cloudflare",
    url: "https://developers.cloudflare.com/cloudflare-one/policies/access/",
    license: "No aplica: protege el acceso a la app, no entrega datos",
    attribution: "Inicio de sesión con código de un solo uso",
    access: "server",
    frequency: "En cada visita",
  },
} as const satisfies Record<string, SourceCatalogEntry>;

/** One entry per media RSS feed, from the same closed list the server proxy uses. */
export const FEED_CATALOG: readonly SourceCatalogEntry[] = NEWS_FEEDS.map((feed) => ({
  id: feed.id,
  name: feed.outlet,
  organization: feed.outlet,
  url: feed.url,
  license: "Solo titular, medio, fecha y enlace",
  attribution: feed.outlet,
  access: "server",
  frequency: "Continua",
  flag: "newsRss",
}));
