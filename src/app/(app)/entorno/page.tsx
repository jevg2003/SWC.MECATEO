"use client";

import { PageTabs } from "@/components/shell/page-tabs";
import { AvisosView } from "@/features/avisos/avisos-view";
import { NoticiasView } from "@/features/noticias/noticias-view";
import { RadarView } from "@/features/radar/radar-view";
import { TimelineView } from "@/features/timeline/timeline-view";

export default function EntornoPage() {
  return (
    <PageTabs
      title="Avisos y noticias"
      description="Lo que cambió en el entorno del café y puede afectar sus precios: avisos generados con sus reglas y titulares de medios colombianos."
      tabs={[
        { value: "radar", label: "Sin revisar", content: <RadarView /> },
        { value: "avisos", label: "Avisos", content: <AvisosView /> },
        { value: "noticias", label: "Noticias", content: <NoticiasView /> },
        { value: "linea-de-tiempo", label: "Línea de tiempo", content: <TimelineView /> },
      ]}
    />
  );
}
