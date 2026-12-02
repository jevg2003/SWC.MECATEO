import type { Metadata } from "next";
import { LandingPage } from "@/features/landing/landing-page";

// Public page behind the Cloudflare bypass: it must stay fully static (no cookies, headers or data fetching).
export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Smart Work Core · Café: comprar y vender con datos",
  description:
    "Herramienta independiente que reúne el precio interno FNC, el contrato C, la TRM y las noticias del café, y calcula el precio máximo al productor.",
};

export default function Page() {
  return <LandingPage />;
}
