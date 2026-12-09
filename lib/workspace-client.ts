import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { adultAuthConfig, callIdentity, passwordChangePath } from "./adult-auth";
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
  const response = await callIdentity(config, route, {
    ...payload,
    sessionToken,
  });
  // The service refuses every operation until a temporary password is replaced.
  if (
    response.status === 403 &&
    (await response
      .clone()
      .json()
      .then((body) => body?.error === "password_change_required")
      .catch(() => false))
  )
    redirect(passwordChangePath);
  return response;
}

export function workspaceRequest(
  operation: string,
  input: Record<string, unknown> = {},
) {
  return adultServiceRequest("workspace", { operation, input });
}
