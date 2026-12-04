import { getOpenRouterKeys } from "@/lib/openrouter";
import { hasCloudflareText } from "@/lib/cloudflare-text";
import { workspaceRequest } from "@/lib/workspace-client";
import { releaseInfo } from "@/lib/release";

export const dynamic = "force-dynamic";
export async function GET() {
  const base = { status: "ok", version: releaseInfo().version };
  const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };
  const access = await workspaceRequest("destinations");
  if (!access.ok || (await access.json().catch(() => null))?.operator !== true)
    return Response.json(base, { headers });
  const openRouterKeys = getOpenRouterKeys();
  const authMode = process.env.AI_GATEWAY_API_KEY
    ? "gateway_key"
    : process.env.VERCEL === "1"
      ? "vercel_oidc"
      : process.env.VERCEL_OIDC_TOKEN
        ? "vercel_oidc"
        : "not_configured";

  return Response.json(
    {
      ...base,
      tutorAuth: authMode,
      tutorAvailability: "not_checked",
      storage: "local_books_7_days",
      narrationConfigured: Boolean(process.env.ELEVENLABS_API_KEY),
      imagesConfigured: Boolean(
        process.env.CLOUDFLARE_API_TOKEN && process.env.CLOUDFLARE_ACCOUNT_ID,
      ),
      providerAvailability: "not_checked",
      textProviders: {
        gatewayConfigured: authMode !== "not_configured",
        openRouterConfigured: openRouterKeys.length > 0,
        cloudflareConfigured: hasCloudflareText(),
      },
    },
    { headers },
  );
}
