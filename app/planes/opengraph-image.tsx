import { ogCard, ogContentType, ogPicture, ogSize } from "@/lib/og-card";

export const alt = "Planes de LeeContigo para familias y colegios";
export const size = ogSize;
export const contentType = ogContentType;

export default async function Image() {
  return ogCard({
    eyebrow: "Planes · Perú",
    title: "Empieza gratis con un lector",
    subtitle: "Compara voz natural, cuentos ilustrados, historial y resumen para imprimir.",
    picture: await ogPicture("semilla-ventana.png"),
  });
}
