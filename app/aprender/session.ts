import "server-only";
import { cookies } from "next/headers";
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
