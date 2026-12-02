import type { FeedHealth } from "@/infrastructure/sources/rss/service";
import { CATALOG, FEED_CATALOG, type SourceCatalogEntry } from "./catalog";
import { fromFeed, withFlag, type Snapshot } from "./snapshots";
import type { FuentesStatus } from "./status-schema";

export interface FuenteRow {
  entry: SourceCatalogEntry;
  snapshot: Snapshot;
  /** State of the server flag, when the source has one. */
  flag?: boolean;
}

export interface FuenteGroup {
  id: string;
  title: string;
  rows: FuenteRow[];
}

export type StatusInput = { state: "pending" | "error" } | { state: "ok"; data: FuentesStatus };

export interface GroupInputs {
  trm: Snapshot;
  news: { snapshot: Snapshot; feeds: FeedHealth[]; off: boolean; fetchedAt?: number };
  status: StatusInput;
  /** Re-reads `/api/fuentes` (flags and Access). */
  retryStatus?: () => void;
}

const noop = () => {};

export function buildGroups(input: GroupInputs): FuenteGroup[] {
  const flags = input.status.state === "ok" ? input.status.data.flags : undefined;
  const row = (entry: SourceCatalogEntry, snapshot: Snapshot): FuenteRow => {
    const flag = entry.flag ? flags?.[entry.flag] : undefined;
    return { entry, snapshot: withFlag(snapshot, flag), ...(flag !== undefined ? { flag } : {}) };
  };

  const feedRow = (entry: SourceCatalogEntry): FuenteRow => {
    const { snapshot: view, feeds, off, fetchedAt } = input.news;
    if (off) return row(entry, { state: "disabled", retry: view.retry });
    const health = feeds.find((feed) => feed.id === entry.id);
    if (health) return row(entry, fromFeed(health, fetchedAt, view.retry ?? noop));
    // No per-feed answer: show the state of the whole request (pending, error) or "unchecked".
    return row(entry, view.state === "pending" || view.state === "error" ? view : { state: "unchecked", retry: view.retry });
  };

  const retry = input.retryStatus ? { retry: input.retryStatus } : {};

  // The flag only switches the automatic PDF capture: the daily manual entry always works.
  const fncRow = (): FuenteRow => {
    const pdfOn = flags?.fncPdf;
    const detail = pdfOn ? "Captura automática del PDF activa" : "Ingreso manual diario; captura automática apagada";
    return { entry: CATALOG.fnc, snapshot: { state: "unchecked", detail, ...retry }, ...(pdfOn !== undefined ? { flag: pdfOn } : {}) };
  };

  const accessRow = (): FuenteRow => {
    if (input.status.state !== "ok") return row(CATALOG.access, { state: input.status.state === "pending" ? "pending" : "unchecked", ...retry });
    if (input.status.data.access.enforced) return row(CATALOG.access, { state: "ok", detail: "protegido", ...retry });
    return row(CATALOG.access, { state: "disabled", detail: "sin configurar", ...retry });
  };

  return [
    { id: "mercado", title: "Mercado", rows: [row(CATALOG.trm, input.trm), fncRow()] },
    { id: "noticias", title: "Noticias", rows: [...FEED_CATALOG.map(feedRow), feedRow(CATALOG.googleNews)] },
    { id: "acceso", title: "Acceso", rows: [accessRow()] },
  ];
}
