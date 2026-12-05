export function longAccountCode(value) {
  if (typeof value !== "string") return null;
  const code = value.trim();
  return /^[A-Za-z0-9_-]{43}$/.test(code) ? code : null;
}

export function mailboxCode(value) {
  if (typeof value !== "string") return null;
  const code = value.trim();
  if (/^[0-9]{5}[ -]?[0-9]{5}$/.test(code)) return code.replace(/[ -]/, "");
  return longAccountCode(code);
}

export const recoveryPath = "/cuenta?accion=recuperar";

export function recoveryLink(code) {
  return recoveryPath + "#" + new URLSearchParams({ codigo: code });
}
