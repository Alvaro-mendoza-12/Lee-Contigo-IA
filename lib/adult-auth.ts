import { getVercelOidcToken } from "@vercel/oidc";

export type AccountMode = "login" | "register" | "recover";
export type AdultSession = { subject: string };
export const sessionSeconds = 30 * 60;
const sessionPattern = /^[A-Za-z0-9_-]{43}$/;
const uuidPattern =
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

type AuthEnvironment = {
  LEECONTIGO_IDENTITY_ORIGIN?: string;
  LEECONTIGO_APP_ORIGIN?: string;
  LEECONTIGO_IDENTITY_TOKEN?: string;
  LEECONTIGO_LOOPBACK_PREVIEW?: string;
  LEECONTIGO_VERCEL_IDENTITY_ORIGIN?: string;
  VERCEL_ENV?: string;
  VERCEL_PROJECT_ID?: string;
  VERCEL_PROJECT_PRODUCTION_URL?: string;
  NODE_ENV?: string;
};

function serverOrigin(value: string | undefined, loopbackHttp: boolean) {
  if (!value) return null;
  try {
    const url = new URL(value);
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (
      url.protocol !== "https:" &&
      !(loopbackHttp && loopback && url.protocol === "http:")
    )
      return null;
    if (
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    )
      return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function adultAuthConfig(env: AuthEnvironment = process.env) {
  // Public deployment binding. The bridge independently verifies the signed team,
  // project and environment claims before forwarding an operation.
  const deployedHere =
    env.VERCEL_PROJECT_ID === "prj_mNL0yfPIp4mT4lOdkrTC2lubRPSa";
  const bridgeOrigin =
    env.LEECONTIGO_VERCEL_IDENTITY_ORIGIN ??
    (deployedHere ? "https://leecontigo-cuentas.tail9b267c.ts.net" : undefined);
  if (bridgeOrigin || deployedHere) {
    const appOrigin = serverOrigin(
      env.LEECONTIGO_APP_ORIGIN ||
        `https://${env.VERCEL_PROJECT_PRODUCTION_URL || ""}`,
      false,
    );
    const identityOrigin = serverOrigin(bridgeOrigin, false);
    if (env.VERCEL_ENV !== "production" || !appOrigin || !identityOrigin)
      return null;
    return { appOrigin, identityOrigin, token: null };
  }
  const appOrigin = serverOrigin(
    env.LEECONTIGO_APP_ORIGIN,
    env.NODE_ENV !== "production" || env.LEECONTIGO_LOOPBACK_PREVIEW === "1",
  );
  const identityOrigin = serverOrigin(env.LEECONTIGO_IDENTITY_ORIGIN, true);
  const token = env.LEECONTIGO_IDENTITY_TOKEN || "";
  if (!appOrigin || !identityOrigin || !/^[a-fA-F0-9]{64}$/.test(token))
    return null;
  return { appOrigin, identityOrigin, token };
}

export type AuthConfig = NonNullable<ReturnType<typeof adultAuthConfig>>;

export function canonicalAccountUrl(
  config: AuthConfig | null,
  host: string | null,
  query: Record<string, string | string[] | undefined>,
) {
  if (config?.token !== null || !host) return null;
  const destination = new URL("/cuenta", config.appOrigin);
  if (host.toLowerCase() === destination.host) return null;
  for (const key of ["accion", "tipo", "aviso", "destino"]) {
    const value = query[key];
    if (typeof value === "string") destination.searchParams.set(key, value);
  }
  return destination.href;
}

export function validSessionToken(value: unknown): value is string {
  return typeof value === "string" && sessionPattern.test(value);
}

export function sessionFromResponse(value: unknown): AdultSession | null {
  if (!value || typeof value !== "object" || !("subject" in value)) return null;
  return typeof value.subject === "string" && uuidPattern.test(value.subject)
    ? { subject: value.subject }
    : null;
}

/** An account created by a workspace owner keeps a temporary password until its first change. */
export function requiresPasswordChange(value: unknown) {
  return Boolean(
    value &&
      typeof value === "object" &&
      "passwordChangeRequired" in value &&
      value.passwordChangeRequired === true,
  );
}

export const passwordChangePath = "/cuenta/nueva-clave";

export async function callIdentity(
  config: AuthConfig,
  operation:
    AccountMode | "session" | "logout" | "workspace" | "learning" | "enroll",
  body: object,
  send: typeof fetch = fetch,
  getWorkloadToken = getVercelOidcToken,
): Promise<Response> {
  try {
    const credential =
      config.token ??
      (await getWorkloadToken({
        audience: "urn:leecontigo:identidad:produccion",
      }));
    if (!credential) return new Response(null, { status: 503 });
    const response = await send(config.identityOrigin + "/v1/" + operation, {
      method: "POST",
      cache: "no-store",
      redirect: "error",
      credentials: "omit",
      headers: {
        Authorization: "Bearer " + credential,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 401) {
      const body = await response
        .clone()
        .json()
        .catch(() => null);
      if (body?.error !== "invalid_credentials")
        return new Response(null, { status: 503 });
    }
    return response;
  } catch {
    return new Response(null, { status: 503 });
  }
}
