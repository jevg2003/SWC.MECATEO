import { requireRegistered } from "@/server/http/require-user";
import { buildFuentesStatus } from "./status";

export const dynamic = "force-dynamic";

/** Read-only state of the server flags and of Cloudflare Access. Never returns keys or env values. */
export async function GET(request: Request) {
  const denied = await requireRegistered(request);
  if (denied) return denied;
  return Response.json(buildFuentesStatus(process.env), { headers: { "Cache-Control": "no-store" } });
}
