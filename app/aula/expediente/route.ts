import { adultServiceRequest } from "@/lib/workspace-client";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const headers = {
    "Cache-Control": "private, no-store",
    Vary: "Cookie",
    "X-Content-Type-Options": "nosniff",
  };
  const result = await adultServiceRequest("learning", {
    operation: "export-profile",
    input: {
      workspaceId: query.get("espacio"),
      profileId: query.get("perfil"),
    },
  });
  if (!result.ok)
    return new Response("Expediente no disponible.", {
      status: result.status,
      headers,
    });
  return new Response(result.body, {
    headers: {
      ...headers,
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="expediente-lector.json"',
    },
  });
}
