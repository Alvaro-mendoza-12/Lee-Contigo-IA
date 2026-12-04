import { closeSync, constants, fstatSync, openSync, readSync } from "node:fs";
import { isAbsolute } from "node:path";

const probeKeys = [
  "cuentas",
  "sesionPrivada",
  "accesoEstudiante",
  "puenteProtegido",
  "respaldo24h",
  "espacioDisco",
];
const freshFor = 15 * 60_000;

function readProbe(path) {
  const file = openSync(
    path,
    constants.O_RDONLY |
      (constants.O_NOFOLLOW ?? 0) |
      (constants.O_NONBLOCK ?? 0),
  );
  try {
    const stat = fstatSync(file);
    if (!stat.isFile() || stat.size > 8192) return null;
    const buffer = Buffer.alloc(stat.size + 1);
    const size = readSync(file, buffer, 0, buffer.length, 0);
    return size === stat.size
      ? JSON.parse(buffer.toString("utf8", 0, size))
      : null;
  } finally {
    closeSync(file);
  }
}

function latestProbe(path, now) {
  const unavailable = { state: "unavailable", checkedAt: null, checks: {} };
  if (!path || !isAbsolute(path)) return unavailable;
  try {
    const result = readProbe(path);
    const checkedAt =
      typeof result?.at === "string" ? Date.parse(result.at) : NaN;
    if (!Number.isFinite(checkedAt) || checkedAt > now + 60_000)
      return unavailable;
    if (
      !probeKeys.every((key) => typeof result?.checks?.[key]?.ok === "boolean")
    )
      return unavailable;
    if (now - checkedAt > freshFor)
      return { state: "stale", checkedAt, checks: {} };
    const checks = Object.fromEntries(
      probeKeys.map((key) => [key, result.checks[key].ok]),
    );
    return {
      state: Object.values(checks).every(Boolean) ? "ok" : "attention",
      checkedAt,
      checks,
    };
  } catch {
    return unavailable;
  }
}

/**
 * @param {import("./mail.mjs").AccountMailDelivery | null} delivery
 * @param {number} now
 * @param {Record<string, string | undefined>} [env]
 */
export function operatorStatus(delivery, now, env = process.env) {
  const transport = delivery?.transport;
  return {
    mail: {
      transport:
        transport === "smtp" || transport === "sendmail"
          ? transport
          : delivery
            ? "other"
            : "none",
      accountNotices: Boolean(delivery?.accountNotice),
    },
    monitor: latestProbe(env.LEECONTIGO_OPERATIONS_STATUS_FILE, now),
  };
}
