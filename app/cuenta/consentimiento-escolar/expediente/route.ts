import { adultServiceRequest } from "@/lib/workspace-client";

export async function GET(request: Request) {
  const result = await adultServiceRequest("learning", {
    operation: "export-school-consent",
    input: { profileId: new URL(request.url).searchParams.get("perfil") },
  });
  const headers = {
    "Cache-Control": "private, no-store",
    Vary: "Cookie",
    "X-Content-Type-Options": "nosniff",
  };
  return result.ok
    ? new Response(result.body, {
        headers: {
          ...headers,
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition":
            'attachment; filename="expediente-escolar.json"',
        },
      })
    : new Response("Expediente no disponible.", {
        status: result.status,
        headers,
      });
}
