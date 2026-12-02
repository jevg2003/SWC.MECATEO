"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { proposalView } from "@/contracts/proposals";
import { applyProposal, rejectProposal } from "./proposals-api";

const TITLES = {
  operation: "Operación para registrar",
  competitor_price: "Precio de la competencia para registrar",
  contract: "Contrato para guardar",
  costs: "Costos para guardar",
} as const;

/** The proposal a `propose_*` tool stored, if this tool result is one. */
export function proposalOf(output: unknown) {
  if (typeof output !== "object" || output === null || !("status" in output) || output.status !== "ok" || !("data" in output)) return null;
  const data = output.data as { proposalId?: unknown; kind?: unknown; rows?: unknown; evidence?: unknown } | null;
  const parsed = proposalView.pick({ kind: true, rows: true, evidence: true }).safeParse({ kind: data?.kind, rows: data?.rows, evidence: data?.evidence });
  return parsed.success && typeof data?.proposalId === "string" ? { id: data.proposalId, ...parsed.data } : null;
}

type Outcome = { kind: "idle" } | { kind: "busy" } | { kind: "done"; text: string } | { kind: "failed"; text: string };

/** The filled fields and two buttons. Nothing is saved until the person presses "Aplicar". */
export function ProposalCard({ proposal }: { proposal: NonNullable<ReturnType<typeof proposalOf>> }) {
  const [outcome, setOutcome] = useState<Outcome>({ kind: "idle" });

  const run = async (work: () => Promise<unknown>, text: string) => {
    setOutcome({ kind: "busy" });
    try {
      await work();
      setOutcome({ kind: "done", text });
    } catch (error) {
      setOutcome({ kind: "failed", text: error instanceof Error ? error.message : "No se pudo completar." });
    }
  };

  return (
    <section aria-label={TITLES[proposal.kind]} className="flex flex-col gap-2 rounded-xl border bg-card px-3.5 py-3">
      <h4 className="text-sm font-medium">{TITLES[proposal.kind]}</h4>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        {proposal.rows.map((row) => (
          <div key={row.label} className="contents">
            <dt className="text-muted-foreground">{row.label}</dt>
            <dd className="min-w-0 break-words">{row.value}</dd>
          </div>
        ))}
      </dl>
      {outcome.kind === "done" ? (
        <p role="status" className="text-sm font-medium">
          {outcome.text}
        </p>
      ) : (
        <>
          {outcome.kind === "failed" && (
            <p role="alert" className="text-sm text-destructive">
              {outcome.text}
            </p>
          )}
          <div className="flex gap-2">
            <Button type="button" size="sm" disabled={outcome.kind === "busy"} onClick={() => run(() => applyProposal(proposal.id), "Listo: quedó registrado.")}>
              Aplicar
            </Button>
            <Button type="button" size="sm" variant="outline" disabled={outcome.kind === "busy"} onClick={() => run(() => rejectProposal(proposal.id), "Descartado: no se guardó nada.")}>
              Descartar
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
