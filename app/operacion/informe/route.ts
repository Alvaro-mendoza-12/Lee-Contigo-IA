import { workspaceRequest } from "@/lib/workspace-client";

export const dynamic = "force-dynamic";

export async function GET() {
  const response = await workspaceRequest("operator-overview");
  const headers = {
    "Cache-Control": "private, no-store",
    Vary: "Cookie",
    "X-Content-Type-Options": "nosniff",
  };
  if (!response.ok)
    return new Response("Informe no disponible.", {
      status: response.status,
      headers,
    });
  return new Response(response.body, {
    headers: {
      ...headers,
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="operacion-leecontigo.json"',
    },
  });
}
