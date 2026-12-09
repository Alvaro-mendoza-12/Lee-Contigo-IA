import "server-only";
import { createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import {
  adultAuthConfig,
  callIdentity,
  validSessionToken,
  type AuthConfig,
} from "@/lib/adult-auth";

export function studentCookie(config: AuthConfig) {
  const secure = config.appOrigin.startsWith("https:");
  return {
    name: secure ? "__Host-leecontigo-estudiante" : "leecontigo-estudiante",
    path: "/",
    secure,
    httpOnly: true,
    sameSite: "lax" as const,
  };
}
// A one-way key for the network that sends the attempt. The address itself never
// leaves this server and the service only counts unsuccessful attempts per key.
async function clientKey() {
  const list = await headers();
  const address = (
    list.get("x-forwarded-for")?.split(",")[0] ??
    list.get("x-real-ip") ??
    ""
  ).trim();
  return address
    ? createHash("sha256")
        .update("leecontigo/lector/" + address)
        .digest("base64url")
    : undefined;
}

export async function readerLogin(
  config: AuthConfig,
  username: string,
  password: string,
) {
  const client = await clientKey();
  return callIdentity(config, "learning", {
    operation: "reader-login",
    input: { username, password, ...(client && { client }) },
  });
}

export async function learnerRequest(
  operation: string,
  input: Record<string, unknown> = {},
  entryCode?: string,
) {
  const config = adultAuthConfig();
  if (!config) return new Response(null, { status: 503 });
  const studentToken =
    entryCode ?? (await cookies()).get(studentCookie(config).name)?.value;
  if (!entryCode && !validSessionToken(studentToken))
    return new Response(null, { status: 401 });
  return callIdentity(config, "learning", { operation, input, studentToken });
}
