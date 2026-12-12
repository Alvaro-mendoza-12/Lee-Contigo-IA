import { StudentStoryStudio } from "@/components/student-story-studio";
import { localScope } from "@/lib/reading-storage";
import Link from "next/link";
export default function Page() {
  return (
    <>
      <nav className="modes">
        <strong>Crear con dibujos</strong>
        <Link href="/crear">Crear con IA y un adulto</Link>
      </nav>
      <StudentStoryStudio scope={localScope} />
    </>
  );
}
