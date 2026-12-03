import { randomBytes } from "node:crypto";
import { readdir, stat, statfs } from "node:fs/promises";
import { join } from "node:path";
import { archivePattern } from "./respaldo.mjs";

const web = "http://localhost:4239";
const publico = "https://lee-contigo-ia-tau.vercel.app";
const timeout = 10000;

export async function inspectBeta(
  backupDir,
  { request = fetch, includePublic = false, now = Date.now } = {},
) {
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
  await Promise.all([
    check("cuentas", async () => {
      const res = await get("http://127.0.0.1:4782/healthz");
      return res.ok && (await res.json()).ready === true;
    }),
    check("sesionPrivada", () => login(web, false)),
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
  ]);
  return {
    at: new Date(now()).toISOString(),
    ok: Object.values(checks).every((item) => item.ok),
    checks,
  };
}

if (import.meta.main) {
  const [folder, option, ...extra] = process.argv.slice(2);
  if (!folder || extra.length || (option && option !== "--publico")) {
    console.error("Uso: node salud.mjs DIRECTORIO_COPIAS [--publico]");
    process.exitCode = 2;
  } else {
    const result = await inspectBeta(folder, {
      includePublic: option === "--publico",
    });
    console.log(JSON.stringify(result));
    if (!result.ok) process.exitCode = 1;
  }
}
