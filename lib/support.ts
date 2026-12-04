// Public contact designated by the operator for LeeContigo's pilot.
const configuredEmail = process.env.LEECONTIGO_PILOT_EMAIL?.trim();
export const schoolPrivacyEmail = "administracion@novvinapp.com";
export const supportEmail =
  configuredEmail && /^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(configuredEmail)
    ? configuredEmail
    : schoolPrivacyEmail;

function emailLink(email: string, subject: string, body?: string) {
  const params = new URLSearchParams({ subject });
  if (body) params.set("body", body);
  return "mailto:" + email + "?" + params.toString().replaceAll("+", "%20");
}

export function supportLink(subject: string, body?: string) {
  return emailLink(supportEmail, subject, body);
}

export function schoolPrivacyLink(subject: string) {
  return emailLink(schoolPrivacyEmail, subject);
}
