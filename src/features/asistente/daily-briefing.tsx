"use client";

import { useEffect, useState } from "react";
import { briefingOutput } from "@/contracts/briefing";
import { fetchJson } from "@/features/mercado/api";

/** "Resumen de hoy": the 17:05 text, at most 5 lines. Nothing is shown until today's summary exists. */
export function DailyBriefing() {
  const [text, setText] = useState<string | null>(null);

  // Plain fetch, not a query: the panel also opens where no query client exists, and a failure only hides the block.
  useEffect(() => {
    let alive = true;
    fetchJson("/api/briefing", briefingOutput)
      .then(({ briefing }) => alive && setText(briefing?.text ?? null))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (!text) return null;
  return (
    <section aria-label="Resumen de hoy" className="flex flex-col gap-1.5 rounded-xl border bg-muted/40 px-3.5 py-3">
      <h4 className="text-sm font-medium">Resumen de hoy</h4>
      {text.split("\n").map((line) => (
        <p key={line} className="text-sm text-muted-foreground">
          {line}
        </p>
      ))}
    </section>
  );
}
