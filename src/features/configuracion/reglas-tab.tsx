"use client";

import { PreferenciasView } from "@/features/preferencias/preferencias-view";
import { SeguimientoSettings } from "@/features/seguimiento/seguimiento-settings";
import { Parametros } from "./parametros";

/** Rules and preferences (thresholds, search terms) and what the user follows, in one tab. */
export function ReglasTab() {
  return (
    <div className="flex min-w-0 flex-col gap-8">
      <Parametros />
      <PreferenciasView />
      <SeguimientoSettings />
    </div>
  );
}
