"use client";

import { useQuery } from "@tanstack/react-query";
import { healthOutput, type Health } from "@/contracts/health";
import { fetchJson } from "@/features/mercado/api";

const REFRESH_MS = 5 * 60_000;

/** The first problem, the worst state first; null when every source is up to date. */
export function firstProblem(health: Health) {
  return health.items.find((item) => item.state === "missing") ?? health.items.find((item) => item.state === "late") ?? null;
}

/** One line: "Todo al día" or the first thing that is missing. No card, and nothing while it loads or if it fails. */
export function HealthStrip() {
  const { data } = useQuery({ queryKey: ["health"], queryFn: () => fetchJson("/api/health", healthOutput), refetchInterval: REFRESH_MS, retry: false });
  if (!data) return null;
  const problem = firstProblem(data);
  return (
    <p role="status" data-tour="precio.salud" className="flex items-center gap-2 text-sm text-muted-foreground">
      <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${problem ? (problem.state === "missing" ? "bg-destructive" : "bg-warning") : "bg-success"}`} />
      {problem ? problem.message : "Todo al día"}
    </p>
  );
}
