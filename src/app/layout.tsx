import type { Metadata } from "next";
import { Geist } from "next/font/google";
import type { ReactNode } from "react";
import { BrandIntro } from "@/components/brand/brand-intro";
import { Providers } from "./providers";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist-sans" });

export const metadata: Metadata = {
  title: "Smart Work Core · Café: comprar y vender con datos",
  description: "TRM, precio interno FNC, cierre del contrato C y noticias del café en un solo lugar, para comprar y vender con datos.",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "48x48" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={geist.variable} suppressHydrationWarning>
      <body>
        <BrandIntro />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
