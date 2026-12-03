import { learnerRequest } from "../session";
export async function GET() {
  const result = await learnerRequest("student-work", { checkOnly: true });
  const headers = { "Cache-Control": "private, no-store" };
  if (!result.ok) return new Response(null, { status: result.status, headers });
  const data = await result.json().catch(() => null);
  if (typeof data?.revision !== "string")
    return new Response(null, { status: 503, headers });
  return Response.json({ revision: data.revision }, { headers });
}
