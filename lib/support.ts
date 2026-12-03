// Public contact designated by the operator for LeeContigo's pilot.
const configuredEmail = process.env.LEECONTIGO_PILOT_EMAIL?.trim();
export const supportEmail =
  configuredEmail && /^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(configuredEmail)
    ? configuredEmail
    : "administracion@novvinapp.com";
export function supportLink(subject: string, body?: string) {
  const params = new URLSearchParams({ subject });
  if (body) params.set("body", body);
  return (
    "mailto:" + supportEmail + "?" + params.toString().replaceAll("+", "%20")
  );
}
