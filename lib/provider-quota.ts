import "server-only";
import { workspaceRequest } from "./workspace-client";

type ProviderUsage =
  | { feature: "reading-tutor" | "reading-help" }
  | { feature: "narration"; characters: number };

/**
 * "plan_allowance" means the adult's weekly allowance (or the platform pool)
 * is spent. Callers degrade to the free alternative: device voice or drawn
 * scenes. The child never sees a price or an upgrade prompt.
 */
export type ProviderDecision =
  | "allowed"
  | "rate_limited"
  | "plan_allowance"
  | "unavailable";

async function decision(response: Response): Promise<ProviderDecision> {
  if (response.status === 429) return "rate_limited";
  if (!response.ok) return "unavailable";
  const body = await response.json().catch(() => null);
  if (body?.allowed === true) return "allowed";
  if (body?.allowed === false) return "plan_allowance";
  return "unavailable";
}

export async function reserveProviderUsage(usage: ProviderUsage) {
  return decision(await workspaceRequest("reserve-provider", usage));
}

/** One AI-illustrated book (six generated images) from the weekly allowance. */
export async function reserveIllustratedBook(): Promise<ProviderDecision> {
  const response = await workspaceRequest("reserve-illustration");
  // The web app and the accounts service are released separately. A service
  // released before this operation answers 400 to an operation it does not
  // know (it takes no input), so keep the earlier behaviour, without a weekly
  // allowance, until the service is updated.
  if (response.status === 400) return "allowed";
  return decision(response);
}
