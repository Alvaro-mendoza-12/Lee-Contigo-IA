import { releaseInfo } from "@/lib/release";

export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(releaseInfo(), {
    headers: { "Cache-Control": "no-store" },
  });
}
