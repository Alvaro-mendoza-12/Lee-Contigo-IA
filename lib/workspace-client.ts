import "server-only";
import { cache } from "react";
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

export type AdultWorkspace = {
  id: string;
  name: string;
  kind: "family" | "school";
  personal?: boolean;
  role: "owner" | "guardian" | "teacher";
};

export const listAdultWorkspaces = cache(async () => {
  const response = await workspaceRequest("list");
  const data: { workspaces: AdultWorkspace[] } | null = response.ok
    ? await response.json()
    : null;
  return { ok: response.ok, status: response.status, workspaces: data?.workspaces ?? [] };
});
