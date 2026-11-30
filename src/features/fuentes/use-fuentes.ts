"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { toSourceView } from "@/features/entorno/source-view";
import { useNews } from "@/features/entorno/use-news";
import { usePeriodo } from "@/features/trm/periodo";
import { useTrm } from "@/features/trm/use-trm";
import { buildGroups, type FuenteGroup, type StatusInput } from "./build-rows";
import { fromView } from "./snapshots";
import { fuentesStatusSchema, type FuentesStatus } from "./status-schema";

/** Server flags and Access state. Read-only booleans: the route never returns secrets. */
function useFuentesStatus() {
  return useQuery<FuentesStatus>({
    queryKey: ["fuentes-status"],
    retry: false,
    staleTime: 5 * 60 * 1000,
    queryFn: async ({ signal }) => {
      const response = await fetch("/api/fuentes", { signal });
      if (!response.ok) throw new Error(`El servidor respondió con el estado ${response.status}.`);
      return fuentesStatusSchema.parse(await response.json());
    },
  });
}

/**
 * Health of every source, read from the same TanStack Query hooks (and cache) the screens use.
 * Each hook only fetches when its data is missing or older than its own `staleTime`, and each
 * source is retried on its own with the `refetch` of its query.
 */
export function useFuentes(): { groups: FuenteGroup[]; total: number } {
  const { dias } = usePeriodo();
  const trm = useTrm(dias);
  const news = useNews();
  const statusQuery = useFuentesStatus();

  const groups = useMemo(() => {
    const status: StatusInput = statusQuery.data ? { state: "ok", data: statusQuery.data } : { state: statusQuery.isError ? "error" : "pending" };
    return buildGroups({
      trm: fromView(toSourceView(trm), { empty: trm.data?.length === 0, error: trm.error }),
      news: {
        snapshot: fromView(news.view, { off: news.data?.off, error: news.query.error }),
        feeds: news.data?.feeds ?? [],
        off: news.data?.off ?? false,
        ...(news.view.updatedAt !== undefined ? { fetchedAt: news.view.updatedAt } : {}),
      },
      status,
      retryStatus: () => void statusQuery.refetch(),
    });
  }, [trm, news.query.error, news.view, news.data, statusQuery]);

  return { groups, total: groups.reduce((sum, group) => sum + group.rows.length, 0) };
}
