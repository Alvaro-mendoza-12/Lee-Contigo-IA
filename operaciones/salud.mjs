import { randomBytes } from "node:crypto";
import { readdir, stat, statfs } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { archivePattern } from "./respaldo.mjs";

const web = "http://localhost:4239";
const publico = "https://lee-contigo-ia-tau.vercel.app";
const timeout = 10000;
const isCommit = (value) =>
  typeof value === "string" && /^[0-9a-f]{40}$/.test(value);

function httpsOrigin(value) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.href !== url.origin + "/")
    throw new TypeError("La sonda necesita un origen HTTPS sin ruta ni credenciales.");
  return url.origin;
}

/**
 * @param {string} backupDir
 * @param {{request?: typeof fetch, includePublic?: boolean, expectedCommit?: string, hostedOrigin?: string, now?: () => number}} [options]
 */
export async function inspectBeta(
  backupDir,
  {
    request = fetch,
    includePublic = false,
    expectedCommit = undefined,
    hostedOrigin = undefined,
    now = Date.now,
  } = {},
) {
  if (
    expectedCommit !== undefined &&
    (!includePublic || !isCommit(expectedCommit))
  )
    throw new TypeError("La verificación de Vercel exige un SHA completo.");
  const hosted = hostedOrigin ? httpsOrigin(hostedOrigin) : undefined;
  /** @type {Record<string, {ok:boolean,ms:number}>} */
  const checks = {};
  const check = async (name, run) => {
    const start = performance.now();
    try {
      checks[name] = {
        ok: Boolean(await run()),
        ms: Math.round(performance.now() - start),
      };
    } catch {
      checks[name] = { ok: false, ms: Math.round(performance.now() - start) };
    }
  };
  const get = (url, options = {}) =>
    request(url, {
      ...options,
      redirect: "error",
      signal: AbortSignal.timeout(timeout),
      cache: "no-store",
    });
  const login = async (origin, secure) => {
    // The synthetic, unknown cookie forces a read-only lookup through the real transport.
    const name = secure ? "__Host-leecontigo-adulto" : "leecontigo-adulto";
    const response = await get(origin + "/cuenta", {
      headers: { Cookie: name + "=" + randomBytes(32).toString("base64url") },
    });
    if (!response.ok) return false;
    const html = await response.text();
    return (
      /<input\b[^>]*\btype="password"/i.test(html) &&
      !html.includes("No pudimos comprobar tu sesión")
    );
  };
  const releaseCommit = async (origin) => {
    const response = await get(origin + "/api/version");
    if (!response.ok) return null;
    const release = await response.json();
    return release?.product === "LeeContigo" && isCommit(release.commit)
      ? release.commit
      : null;
  };
  await Promise.all([
    check("cuentas", async () => {
      const res = await get("http://127.0.0.1:4782/healthz");
      return res.ok && (await res.json()).ready === true;
    }),
    check("sesionPrivada", () => login(web, Boolean(hosted))),
    check("accesoEstudiante", async () => {
      const res = await get(web + "/aprender");
      return res.ok && /<input\b[^>]*\bname="code"/i.test(await res.text());
    }),
    check("puenteProtegido", async () => {
      const res = await get("http://127.0.0.1:4791/v1/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      return (
        res.status === 401 &&
        (await res.json()).error === "unauthorized_service"
      );
    }),
    check("respaldo24h", async () => {
      const files = (await readdir(backupDir, { withFileTypes: true })).filter(
        (entry) => entry.isFile() && archivePattern.test(entry.name),
      );
      const mostRecent = files
        .map((f) => f.name)
        .sort()
        .at(-1);
      if (!mostRecent) return false;
      const info = await stat(join(backupDir, mostRecent));
      const age = now() - info.mtimeMs;
      return info.size > 0 && age >= -60_000 && age <= 24 * 3_600_000;
    }),
    check("espacioDisco", async () => {
      const d = await statfs(backupDir);
      return d.bavail * d.bsize >= 1024 ** 3 && d.bavail / d.blocks >= 0.1;
    }),
    ...(includePublic
      ? [check("sesionVercel", () => login(publico, true))]
      : []),
    ...(expectedCommit
      ? [
          check(
            "commitVercel",
            async () => (await releaseCommit(publico)) === expectedCommit,
          ),
        ]
      : []),
    ...(hosted
      ? [
          check("sesionHttps", () => login(hosted, true)),
          check("commitHttps", async () => {
            const [live, local] = await Promise.all([
              releaseCommit(hosted),
              releaseCommit(web),
            ]);
            return live !== null && live === local;
          }),
        ]
      : []),
  ]);
  return {
    at: new Date(now()).toISOString(),
    ok: Object.values(checks).every((item) => item.ok),
    checks,
  };
}

if (import.meta.main) {
  let args;
  try {
    args = parseArgs({
      allowPositionals: true,
      options: { publico: { type: "boolean" }, commit: { type: "string" } },
    });
  } catch {
    // Present the same usage for invalid or incomplete flags.
  }
  const [folder, ...extra] = args?.positionals ?? [];
  const includePublic = args?.values.publico === true;
  const expectedCommit = args?.values.commit;
  if (
    !folder ||
    extra.length ||
    (expectedCommit !== undefined &&
      (!includePublic || !isCommit(expectedCommit)))
  ) {
    console.error(
      "Uso: node salud.mjs DIRECTORIO_COPIAS [--publico [--commit SHA]]",
    );
    process.exitCode = 2;
  } else {
    const result = await inspectBeta(folder, {
      includePublic,
      expectedCommit,
      hostedOrigin: process.env.LEECONTIGO_HEALTH_PUBLIC_ORIGIN,
    });
    console.log(JSON.stringify(result));
    if (!result.ok) process.exitCode = 1;
  }
}
