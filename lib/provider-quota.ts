import "server-only";
import { workspaceRequest } from "./workspace-client";

type ProviderUsage =
  | { feature: "reading-tutor" | "reading-help" }
  | { feature: "narration"; characters: number };

export async function reserveProviderUsage(usage: ProviderUsage) {
  const response = await workspaceRequest("reserve-provider", usage);
  if (response.status === 429) return "rate_limited";
  if (response.ok) {
    const body = await response.json().catch(() => null);
    if (body?.allowed === true) return "allowed";
  }
  return "unavailable";
}
