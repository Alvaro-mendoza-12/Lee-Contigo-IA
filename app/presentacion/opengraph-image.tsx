import { ogCard, ogContentType, ogPicture, ogSize } from "@/lib/og-card";

export const alt = "Presentación de LeeContigo para familias y colegios";
export const size = ogSize;
export const contentType = ogContentType;

export default async function Image() {
  return ogCard({
    eyebrow: "Presentación",
    title: "Así se acompaña una lectura",
    subtitle: "Prueba un cuento, sigue un aula de ejemplo y compara la propuesta.",
    picture: await ogPicture("bosque-luciernaga.png"),
  });
}
