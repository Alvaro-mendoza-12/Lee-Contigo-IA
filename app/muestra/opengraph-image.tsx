import { ogCard, ogContentType, ogPicture, ogSize } from "@/lib/og-card";

export const alt = "Prueba el acompañamiento lector de LeeContigo";
export const size = ogSize;
export const contentType = ogContentType;

export default async function Image() {
  return ogCard({
    eyebrow: "Pruébalo sin cuenta",
    title: "Lee, pide una pista y descubre",
    subtitle: "Un fragmento y tres etapas lectoras para ver cómo acompaña LeeContigo.",
    picture: await ogPicture("cometa-escenas.png", 2),
  });
}
