import type { Metadata } from "next";
import { PrecioScreen } from "@/features/precio/precio-screen";
import { currentRole } from "@/server/current-role";

export const metadata: Metadata = { title: "Precio máximo" };

export default async function PrecioPage() {
  const role = await currentRole();
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-4">
      <h1 className="shrink-0 text-xl font-semibold tracking-tight">Precio máximo pagable</h1>
      <PrecioScreen isAdmin={role === "ADMIN"} />
    </div>
  );
}
