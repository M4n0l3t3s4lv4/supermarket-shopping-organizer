import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mis Compras – Súper de Tandil",
    short_name: "Mis Compras",
    description: "Compará precios de los súper de Tandil y armá tu lista de compras.",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f6f5",
    theme_color: "#0b8a42",
    lang: "es-AR",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
