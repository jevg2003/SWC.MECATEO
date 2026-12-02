"use client";

import dynamic from "next/dynamic";
import { BandView } from "./band-view";
import type { AdminPart } from "./admin-view";

// Separate chunk, requested only when rendered: a USER never downloads cost names or the editor.
const AdminView = dynamic(() => import("./admin-view"), { loading: () => <p>Cargando…</p> });

/** The content of one tab of /precio: the band query for everyone, the administrator parts only for an ADMIN. */
export function PrecioScreen({ isAdmin, part = "consulta" }: { isAdmin: boolean; part?: "consulta" | AdminPart }) {
  if (part === "consulta") return <BandView isAdmin={isAdmin} />;
  return isAdmin ? <AdminView part={part} /> : null;
}
