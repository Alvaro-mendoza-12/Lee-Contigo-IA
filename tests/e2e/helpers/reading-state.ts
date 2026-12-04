export const appUrl = process.env.TEST_BASE_URL || "http://127.0.0.1:4173";

export function readingState(
  localStorage: { name: string; value: string }[] = [],
) {
  const origin = new URL(appUrl).origin;
  const value = process.env.LEECONTIGO_E2E_ADULT;
  return {
    cookies: value
      ? [
          {
            name: "leecontigo-adulto",
            value,
            domain: new URL(origin).hostname,
            path: "/",
            expires: -1,
            httpOnly: true,
            secure: false,
            sameSite: "Lax" as const,
          },
        ]
      : [],
    origins: localStorage.length ? [{ origin, localStorage }] : [],
  };
}
