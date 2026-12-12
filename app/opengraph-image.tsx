import { ogCard, ogContentType, ogPicture, ogSize, sharedCover } from "@/lib/og-card";

export const alt = "LeeContigo IA: cuentos con pistas para leer a tu ritmo";
export const size = ogSize;
export const contentType = ogContentType;

export default async function Image() {
  return ogCard({
    eyebrow: "Un mundo en cada historia",
    title: "Cuentos para leer a tu ritmo",
    subtitle: "Pistas de comprensión, voz y una guía para familias y docentes.",
    picture: await ogPicture(sharedCover),
  });
}
