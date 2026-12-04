import Link from "next/link";
import { BookOpen, ArrowLeft } from "lucide-react";
export default function NotFound() {
  return (
    <div className="container empty-page">
      <BookOpen size={44} />
      <h1>Esta página se nos perdió entre los libros.</h1>
      <p>Puedes elegir otra lectura en la biblioteca.</p>
      <Link href="/biblioteca" className="button">
        <ArrowLeft size={18} />
        Ir a la biblioteca
      </Link>
    </div>
  );
}
