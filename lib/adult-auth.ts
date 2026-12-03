import { createHmac, timingSafeEqual } from "node:crypto";

export const sessionSeconds = 30 * 60;
export type AdultSession = { subject: string };
type AuthEnvironment = {
  LEECONTIGO_AUTH_ORIGIN?: string;
  LEECONTIGO_APP_ORIGIN?: string;
  LEECONTIGO_SESSION_SECRET?: string;
  LEECONTIGO_BETA_INVITATIONS?: string;
  NODE_ENV?: string;
};

function serverOrigin(value: string | undefined, local: boolean) {
  if (!value) return null;
  try {
    const url = new URL(value);
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (
      url.protocol !== "https:" &&
      !(local && loopback && url.protocol === "http:")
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
  const local = env.NODE_ENV !== "production";
  const appOrigin = serverOrigin(env.LEECONTIGO_APP_ORIGIN, local);
  const providerOrigin = serverOrigin(env.LEECONTIGO_AUTH_ORIGIN, local);
  const secret = env.LEECONTIGO_SESSION_SECRET || "";
  const invited = new Set(
    (env.LEECONTIGO_BETA_INVITATIONS || "")
      .split(",")
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean),
  );
  if (
    !appOrigin ||
    !providerOrigin ||
    !/^[a-fA-F0-9]{64}$/.test(secret) ||
    !invited.size
  )
    return null;
  const openAccess = invited.size === 1 && invited.has("*");
  if (
    !openAccess &&
    [...invited].some((email) => !/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(email))
  )
    return null;
  const key = Buffer.from(secret, "hex");
  const sessionScope = digest(
    key,
    [appOrigin, providerOrigin, ...[...invited].sort()].join("\n"),
  );
  return { appOrigin, providerOrigin, invited, openAccess, sessionScope, key };
}

type AuthConfig = NonNullable<ReturnType<typeof adultAuthConfig>>;

function digest(key: Buffer, value: string) {
  return createHmac("sha256", key).update(value).digest("base64url");
}

export function issueAdultSession(
  providerId: string,
  config: AuthConfig,
  now = Date.now(),
) {
  const subject = digest(
    config.key,
    "adult-subject:" + config.providerOrigin + ":" + providerId,
  );
  const expires = Math.floor(now / 1000) + sessionSeconds;
  const payload = ["v1", subject, expires].join(".");
  return (
    payload + "." + digest(config.key, config.sessionScope + ":" + payload)
  );
}

export function verifyAdultSession(
  value: string | undefined,
  config: AuthConfig,
  now = Date.now(),
): AdultSession | null {
  if (!value) return null;
  const parts = /^v1\.([A-Za-z0-9_-]{43})\.(\d{10})\.([A-Za-z0-9_-]{43})$/.exec(
    value,
  );
  if (!parts) return null;
  const [, subject, expires, signature] = parts;
  const seconds = Math.floor(now / 1000);
  if (Number(expires) <= seconds || Number(expires) > seconds + sessionSeconds)
    return null;
  const expected = digest(
    config.key,
    config.sessionScope + ":v1." + subject + "." + expires,
  );
  return timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
    ? { subject }
    : null;
}

export type LoginFields = {
  email: string;
  password: string;
  secondFactor: string;
};
export type LoginFailure =
  "credentials" | "factor" | "limit" | "account" | "unavailable";
type LoginResult =
  { ok: true; providerId: string } | { ok: false; reason: LoginFailure };

// Novvin issues a social session for this login. Close it before creating our own session.
export async function authenticateAdult(
  config: AuthConfig,
  fields: LoginFields,
  send: typeof fetch = fetch,
): Promise<LoginResult> {
  if (
    !config.openAccess &&
    !config.invited.has(fields.email.trim().toLowerCase())
  )
    return { ok: false, reason: "credentials" };
  const headers = {
    Origin: config.appOrigin,
    "X-Novvin-Web-Session": "web-v1",
  };
  const options = { cache: "no-store", redirect: "error" } as const;
  try {
    const response = await send(config.providerOrigin + "/v1/auth/login", {
      ...options,
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(6500),
      body: JSON.stringify({
        client: "web",
        deviceLabel: "LeeContigo · acceso adulto",
        email: fields.email,
        password: fields.password,
        ...(fields.secondFactor &&
          (/^\d{6}$/.test(fields.secondFactor)
            ? { totpCode: fields.secondFactor }
            : { backupCode: fields.secondFactor })),
      }),
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      if (response.status === 429) return { ok: false, reason: "limit" };
      if (response.status === 401)
        return {
          ok: false,
          reason: body?.requiresTwoFactor === true ? "factor" : "credentials",
        };
      if (response.status === 409 || body?.error === "ACCOUNT_SUSPENDED")
        return { ok: false, reason: "account" };
      return { ok: false, reason: "unavailable" };
    }

    const sessionCookie = response.headers
      .getSetCookie()
      .map((cookie) => cookie.split(";", 1)[0])
      .find((cookie) =>
        /^(?:__Secure-)?novvin-web-session=[A-Za-z0-9_-]{32,4096}$/.test(
          cookie,
        ),
      );
    if (!sessionCookie) return { ok: false, reason: "unavailable" };
    const closed = await send(config.providerOrigin + "/v1/auth/web-session", {
      ...options,
      method: "DELETE",
      headers: { ...headers, Cookie: sessionCookie },
      signal: AbortSignal.timeout(6500),
    });
    const status = closed.ok && (await closed.json());
    if (
      status?.revoked !== true ||
      status.ok !== true ||
      !body?.accessToken ||
      typeof body.user?.id !== "string" ||
      !/^[a-f0-9-]{36}$/i.test(body.user.id)
    ) {
      return { ok: false, reason: "unavailable" };
    }
    return { ok: true, providerId: body.user.id };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}
