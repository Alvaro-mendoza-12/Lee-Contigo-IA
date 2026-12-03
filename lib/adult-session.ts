import "server-only";
import { cookies } from "next/headers";
import {
  adultAuthConfig,
  issueAdultSession,
  sessionSeconds,
  verifyAdultSession,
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

export async function getAdultSession() {
  const config = adultAuthConfig();
  if (!config) return null;
  const { name } = cookieSettings(config.appOrigin);
  return verifyAdultSession((await cookies()).get(name)?.value, config);
}

export async function startAdultSession(
  providerId: string,
  config: NonNullable<ReturnType<typeof adultAuthConfig>>,
) {
  (await cookies()).set({
    ...cookieSettings(config.appOrigin),
    value: issueAdultSession(providerId, config),
    maxAge: sessionSeconds,
  });
}

export async function endAdultSession(
  config: NonNullable<ReturnType<typeof adultAuthConfig>>,
) {
  (await cookies()).set({
    ...cookieSettings(config.appOrigin),
    value: "",
    maxAge: 0,
  });
}
