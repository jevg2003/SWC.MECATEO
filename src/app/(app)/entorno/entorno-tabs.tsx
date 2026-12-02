"use client";

import { PageTabs } from "@/components/shell/page-tabs";
import { AvisosView } from "@/features/avisos/avisos-view";
import { NoticiasView } from "@/features/noticias/noticias-view";

/** An old link to the radar or the timeline lands on Avisos: `PageTabs` opens the first tab for an unknown one. */
export function EntornoTabs() {
  return (
    <PageTabs
      tour="entorno"
      title="Avisos y noticias"
      description="Lo que cambió en el entorno del café y puede afectar sus precios: avisos generados con sus reglas y titulares de medios colombianos."
      tabs={[
        { value: "avisos", label: "Avisos", content: <AvisosView /> },
        { value: "noticias", label: "Noticias", content: <NoticiasView /> },
      ]}
    />
  );
}
