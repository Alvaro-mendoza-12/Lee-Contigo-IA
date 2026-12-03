import "server-only";
import { headers } from "next/headers";
import { adultAuthConfig, callIdentity } from "./adult-auth";
import { currentAdultToken } from "./adult-session";

export async function sameWorkspaceOrigin() {
  const config = adultAuthConfig();
  return Boolean(
    config && (await headers()).get("origin") === config.appOrigin,
  );
}

export async function adultServiceRequest(
  route: "workspace" | "learning",
  payload: Record<string, unknown>,
): Promise<Response> {
  const config = adultAuthConfig();
  if (!config) return new Response(null, { status: 503 });
  const sessionToken = await currentAdultToken(config);
  if (!sessionToken) return new Response(null, { status: 401 });
  return callIdentity(config, route, { ...payload, sessionToken });
}

export function workspaceRequest(
  operation: string,
  input: Record<string, unknown> = {},
) {
  return adultServiceRequest("workspace", { operation, input });
}
