import { ogCard, ogContentType, ogPicture, ogSize } from "@/lib/og-card";

export const alt = "LeeContigo para colegios";
export const size = ogSize;
export const contentType = ogContentType;

export default async function Image() {
  return ogCard({
    eyebrow: "Para colegios",
    title: "Lectura guiada para todo el aula",
    subtitle: "Grupos, códigos para estudiantes e informes de lectura por lector.",
    picture: await ogPicture("sendero-libro-4.png", 2),
  });
}
