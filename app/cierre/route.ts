import { readFile } from "node:fs/promises";
import path from "node:path";
import { releaseInfo } from "@/lib/release";

export const dynamic = "force-dynamic";

export async function GET() {
  const [latest, current, previous] = await Promise.all(
    [
      "portada-y-planes.md",
      "evolucion-plataforma.md",
      "cierre-beta-1.0.md",
    ].map((file) => readFile(path.join(process.cwd(), "docs", file), "utf8")),
  );
  const report =
    latest +
    "\n\n---\n\n# Anexo histórico · Entrega 1.1\n\n" +
    current +
    "\n\n---\n\n# Anexo histórico · Entrega 1.0\n\n" +
    previous;
  const { commit } = releaseInfo();
  const repo = "https://github.com/Alvaro-mendoza-12/Lee-Contigo-IA";
  const base = repo + "/blob/" + (commit ?? "preproducci%C3%B3n") + "/docs/";
  const portable = report.replace(
    /\]\(([^)\s]+)\)/g,
    (_, href: string) => "](" + new URL(href, base).href + ")",
  );
  const source = commit
    ? `Commit desplegado: [${commit}](${repo}/commit/${commit}).`
    : "La compilación local carece de identificador Git de despliegue.";
  return new Response(portable + "\n" + source + "\n", {
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="LeeContigo-Beta-1.2-informe-final.md"',
      "X-Content-Type-Options": "nosniff",
    },
  });
}
