"use client";

import dynamic from "next/dynamic";
import { BandView } from "./band-view";

// Separate chunk, requested only when rendered: a USER never downloads cost names or the editor.
const AdminView = dynamic(() => import("./admin-view"), { loading: () => <p>Cargando…</p> });

export function PrecioScreen({ isAdmin }: { isAdmin: boolean }) {
  return isAdmin ? <AdminView /> : <BandView />;
}
