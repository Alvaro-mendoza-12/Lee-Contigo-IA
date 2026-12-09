import "server-only";
import { cookies } from "next/headers";
import {
  adultAuthConfig,
  callIdentity,
  requiresPasswordChange,
  sessionFromResponse,
  sessionSeconds,
  validSessionToken,
  type AuthConfig,
} from "./adult-auth";

function cookieSettings(appOrigin: string) {
  const secure = appOrigin.startsWith("https:");
  return {
    name: secure ? "__Host-leecontigo-adulto" : "leecontigo-adulto",
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
  };
}

export async function currentAdultToken(config: AuthConfig) {
  const token = (await cookies()).get(
    cookieSettings(config.appOrigin).name,
  )?.value;
  return validSessionToken(token) ? token : null;
}

export async function readAdultAccess() {
  const config = adultAuthConfig();
  if (!config) return { status: "disabled" } as const;
  const token = await currentAdultToken(config);
  if (!token) return { status: "signed-out" } as const;
  const response = await callIdentity(config, "session", {
    sessionToken: token,
  });
  if (response.status === 401) return { status: "signed-out" } as const;
  const data = response.ok ? await response.json().catch(() => null) : null;
  const session = sessionFromResponse(data);
  if (session && requiresPasswordChange(data))
    // Signed in only to replace the temporary password: no other adult page applies.
    return { status: "password-change" } as const;
  return session
    ? ({ status: "active", session } as const)
    : ({ status: "unavailable" } as const);
}

export async function getAdultSession() {
  const access = await readAdultAccess();
  return access.status === "active" ? access.session : null;
}

export async function startAdultSession(config: AuthConfig, token: string) {
  const store = await cookies();
  const settings = cookieSettings(config.appOrigin);
  const childCookie = settings.secure
    ? "__Host-leecontigo-estudiante"
    : "leecontigo-estudiante";
  const studentToken = store.get(childCookie)?.value;
  if (validSessionToken(studentToken))
    await callIdentity(config, "learning", {
      operation: "student-logout",
      input: {},
      studentToken,
    });
  store.set({ ...settings, name: childCookie, value: "", maxAge: 0 });
  store.set({
    ...cookieSettings(config.appOrigin),
    value: token,
    maxAge: sessionSeconds,
  });
}

export async function endAdultSession(config: AuthConfig) {
  const store = await cookies();
  const settings = cookieSettings(config.appOrigin);
  const sessionToken = store.get(settings.name)?.value;
  const revoked =
    !validSessionToken(sessionToken) ||
    (await callIdentity(config, "logout", { sessionToken })).ok;
  store.set({ ...settings, value: "", maxAge: 0 });
  return revoked;
}
