import type { SignalEvidence } from "@/core/domain/signal";

export const EVIDENCE_LABELS: Record<SignalEvidence["kind"], string> = {
  observation: "Dato de indicador",
  news: "Noticia",
};
