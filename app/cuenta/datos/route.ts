import { workspaceRequest } from "@/lib/workspace-client";

export const dynamic = "force-dynamic";

export async function GET() {
  const response = await workspaceRequest("export-account");
  const headers = {
    "Cache-Control": "private, no-store",
    Vary: "Cookie",
    "X-Content-Type-Options": "nosniff",
  };
  if (!response.ok)
    return new Response("Datos no disponibles.", {
      status: response.status,
      headers,
    });
  return new Response(response.body, {
    headers: {
      ...headers,
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="mi-cuenta-lectora.json"',
    },
  });
}
