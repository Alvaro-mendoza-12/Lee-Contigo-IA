import { sameWorkspaceOrigin, workspaceRequest } from "@/lib/workspace-client";

export const dynamic = "force-dynamic";
export async function POST() {
  const headers = {
    "Cache-Control": "private, no-store",
    Vary: "Cookie",
    "X-Content-Type-Options": "nosniff",
  };
  if (!(await sameWorkspaceOrigin()))
    return new Response("Acceso no disponible.", { status: 403, headers });
  const response = await workspaceRequest("issue-recovery-key");
  if (!response.ok)
    return new Response("No se pudo crear la clave de respaldo.", {
      status: response.status,
      headers,
    });
  const { key } = await response.json();
  return new Response(
    "LeeContigo · Clave privada de recuperación\n\n" +
      key +
      "\n\nGuárdala fuera de este dispositivo. Si pierdes el acceso antes de verificar tu correo, comienza el trámite desde la página de recuperación de LeeContigo. Esta clave reemplaza a la anterior.\n",
    {
      headers: {
        ...headers,
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition":
          'attachment; filename="leecontigo-clave-de-respaldo.txt"',
      },
    },
  );
}
