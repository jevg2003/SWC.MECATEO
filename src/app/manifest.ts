import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mercado del Café",
    short_name: "Café",
    description: "Precios del café, TRM y alertas para decidir compras y ventas.",
    start_url: "/",
    display: "standalone",
    background_color: "#1A1F24",
    theme_color: "#1A1F24",
    icons: [
      { src: "/icon.svg", type: "image/svg+xml", sizes: "any" },
      { src: "/icon-192.png", type: "image/png", sizes: "192x192" },
      { src: "/icon-512.png", type: "image/png", sizes: "512x512" },
      { src: "/icon-maskable-512.png", type: "image/png", sizes: "512x512", purpose: "maskable" },
    ],
  };
}
