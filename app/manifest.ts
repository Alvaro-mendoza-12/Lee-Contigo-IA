import type { MetadataRoute } from "next";
import { paperColor, siteDescription, siteName, themeColor } from "@/lib/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: siteName,
    short_name: "LeeContigo",
    description: siteDescription,
    lang: "es",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: paperColor,
    theme_color: themeColor,
    categories: ["education", "books", "kids"],
    icons: [
      { src: "/icons/icono-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icono-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/icono-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Cuentos",
        short_name: "Cuentos",
        description: "Elegir un cuento de la biblioteca",
        url: "/biblioteca",
        icons: [{ src: "/icons/icono-192.png", sizes: "192x192" }],
      },
      {
        name: "Mis lecturas",
        short_name: "Mis lecturas",
        description: "Entrar con el código de lector",
        url: "/aprender",
        icons: [{ src: "/icons/icono-192.png", sizes: "192x192" }],
      },
      {
        name: "Acompañar",
        short_name: "Acompañar",
        description: "Seguimiento para familias y docentes",
        url: "/acompanar",
        icons: [{ src: "/icons/icono-192.png", sizes: "192x192" }],
      },
    ],
  };
}
