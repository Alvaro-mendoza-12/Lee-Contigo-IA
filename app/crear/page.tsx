import { hasTextAi } from "@/lib/structured-ai";
export const dynamic = "force-dynamic";
import Link from "next/link";
import type { Metadata } from "next";
import { StoryCreator } from "@/components/story-creator";

export const metadata: Metadata = {
  title: "Crea tu cuento con IA",
  description:
    "Imagina una historia, léela como un libro y descubre qué aprendiste.",
};

export default function CreateStoryPage() {
  return (
    <>
      <nav className="modes">
        <Link href="/crear/escenas">Crear con dibujos · Sin IA</Link>
        <strong>Crear con IA y un adulto</strong>
      </nav>
      {!hasTextAi() && (
        <p className="ai-notice">
          La generación con IA necesita un proveedor conectado. Puedes{" "}
          <Link href="/crear/escenas">
            crear un cuento ilustrado con escenas
          </Link>{" "}
          en este dispositivo.
        </p>
      )}
      <StoryCreator />
    </>
  );
}
