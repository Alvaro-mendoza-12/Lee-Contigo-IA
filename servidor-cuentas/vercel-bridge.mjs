import { constants, createPublicKey, verify } from "node:crypto";
import { createServer } from "node:http";

const issuer = "https://oidc.vercel.com/novvin";
const jwksUrl = issuer + "/.well-known/jwks";
const audience = "urn:leecontigo:identidad:produccion";
const subject = "owner:novvin:project:lee-contigo-ia:environment:production";
const paths = new Set(
  [
    "register",
    "recover",
    "login",
    "session",
    "logout",
    "enroll",
    "workspace",
    "learning",
  ].map((name) => "/v1/" + name),
);
const minute = 60_000;
const utf8 = new TextDecoder("utf-8", { fatal: true });

class BridgeError extends Error {
  constructor(status) {
    super("bridge_error");
    this.status = status;
  }
}
const reject = (status) => {
  throw new BridgeError(status);
};

async function limited(stream, max, status) {
  const chunks = [];
  let size = 0;
  for await (const bytes of stream) {
    size += bytes.length;
    if (size > max) reject(status);
    chunks.push(bytes);
  }
  return Buffer.concat(chunks, size);
}

function jwtJson(part) {
  const value = JSON.parse(utf8.decode(Buffer.from(part, "base64url")));
  if (!value || typeof value !== "object" || Array.isArray(value)) reject(401);
  return value;
}

export function verifyVercelWorkload(
  { teamId, projectId },
  { request = fetch, now = Date.now } = {},
) {
  if (
    !/^team_[A-Za-z0-9]{8,64}$/.test(teamId ?? "") ||
    !/^prj_[A-Za-z0-9]{8,64}$/.test(projectId ?? "")
  )
    throw new Error(
      "Se requieren los identificadores del proyecto y del equipo de producción.",
    );
  let keys = new Map(),
    expires = 0,
    lastAttempt = -Infinity,
    refresh;

  async function readKeys() {
    const response = await request(jwksUrl, {
      redirect: "error",
      credentials: "omit",
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok || !response.body) reject(503);
    const result = JSON.parse(
      utf8.decode(await limited(response.body, 65536, 503)),
    );
    if (!Array.isArray(result.keys) || result.keys.length > 32) reject(503);
    const next = new Map();
    for (const jwk of result.keys) {
      if (
        jwk?.kty !== "RSA" ||
        jwk.alg !== "RS256" ||
        jwk.use !== "sig" ||
        typeof jwk.kid !== "string"
      )
        continue;
      if (jwk.d || next.has(jwk.kid)) reject(503);
      const key = createPublicKey({ format: "jwk", key: jwk });
      if (
        key.asymmetricKeyDetails.modulusLength < 2048 ||
        key.asymmetricKeyDetails.modulusLength > 4096
      )
        continue;
      next.set(jwk.kid, key);
    }
    if (!next.size) reject(503);
    keys = next;
    expires = now() + 5 * minute;
  }

  async function keyFor(kid) {
    if (expires > now() && keys.has(kid)) return keys.get(kid);
    // Bound network work for unknown kids and merge simultaneous refresh requests.
    if (!refresh && now() - lastAttempt >= 30_000) {
      lastAttempt = now();
      refresh = readKeys()
        .catch(() => reject(503))
        .finally(() => {
          refresh = undefined;
        });
    }
    if (refresh) await refresh;
    if (expires <= now()) reject(503);
    return keys.get(kid) ?? reject(401);
  }

  return async function verifyToken(token) {
    if (typeof token !== "string" || token.length > 12_000) reject(401);
    const parts = token.split(".");
    if (
      parts.length !== 3 ||
      parts.some(
        (part) =>
          !part ||
          !/^[A-Za-z0-9_-]+$/.test(part) ||
          Buffer.from(part, "base64url").toString("base64url") !== part,
      )
    )
      reject(401);
    let header, claims;
    try {
      header = jwtJson(parts[0]);
      claims = jwtJson(parts[1]);
    } catch {
      reject(401);
    }
    if (
      header.alg !== "RS256" ||
      typeof header.kid !== "string" ||
      !/^[A-Za-z0-9._-]{1,128}$/.test(header.kid) ||
      (header.typ !== undefined && header.typ !== "JWT") ||
      Object.keys(header).some((k) => !["alg", "kid", "typ"].includes(k))
    )
      reject(401);
    if (
      claims.iss !== issuer ||
      claims.aud !== audience ||
      claims.sub !== subject ||
      claims.owner !== "novvin" ||
      claims.project !== "lee-contigo-ia" ||
      claims.environment !== "production" ||
      claims.owner_id !== teamId ||
      claims.project_id !== projectId
    )
      reject(401);
    const key = await keyFor(header.kid);
    const valid = verify(
      "RSA-SHA256",
      Buffer.from(parts[0] + "." + parts[1]),
      { key, padding: constants.RSA_PKCS1_PADDING },
      Buffer.from(parts[2], "base64url"),
    );
    if (!valid) reject(401);
    const seconds = Math.floor(now() / 1000);
    const { iat, nbf, exp } = claims;
    if (
      ![iat, nbf, exp].every((v) => Number.isSafeInteger(v) && v > 0) ||
      exp <= seconds ||
      exp <= iat ||
      exp <= nbf ||
      iat > seconds + 30 ||
      nbf > seconds + 30 ||
      exp - iat > 7200 + 30
    )
      reject(401);
  };
}

export function createVercelBridge(
  { token, teamId, projectId },
  { jwksFetch = fetch, upstreamFetch = fetch, now = Date.now } = {},
) {
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/i.test(token))
    throw new Error("Falta la credencial local del servicio de cuentas.");
  const authenticate = verifyVercelWorkload(
    { teamId, projectId },
    { request: jwksFetch, now },
  );
  const server = createServer(
    {
      maxHeaderSize: 16384,
      headersTimeout: 5000,
      requestTimeout: 12000,
      connectionsCheckingInterval: 1000,
      keepAliveTimeout: 3000,
    },
    async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("X-Content-Type-Options", "nosniff");
      try {
        if (!paths.has(req.url)) reject(404);
        if (req.method !== "POST") {
          res.setHeader("Allow", "POST");
          reject(405);
        }
        if (
          req.headersDistinct.authorization?.length !== 1 ||
          !req.headers.authorization.startsWith("Bearer ")
        )
          reject(401);
        const max = req.url === "/v1/learning" ? 65536 : 4096;
        if (
          req.headers["content-type"]?.split(";")[0].trim().toLowerCase() !==
            "application/json" ||
          req.headers["content-encoding"]
        )
          reject(415);
        if (Number(req.headers["content-length"]) > max) reject(413);
        await authenticate(req.headers.authorization.slice(7));
        const data = await limited(
          req.iterator({ destroyOnReturn: false }),
          max,
          413,
        );
        // Identity validates the JSON schema and adult/student credentials independently.
        const reply = await upstreamFetch("http://127.0.0.1:4782" + req.url, {
          method: "POST",
          headers: {
            Authorization: "Bearer " + token,
            "Content-Type": "application/json",
          },
          body: data,
          redirect: "error",
          credentials: "omit",
          signal: AbortSignal.timeout(5000),
        });
        if (
          reply.status >= 500 ||
          reply.status < 200 ||
          (reply.status >= 300 && reply.status < 400)
        )
          reject(503);
        if (reply.status === 204) {
          res.writeHead(204);
          return res.end();
        }
        if (
          !reply.body ||
          reply.headers.get("content-type")?.split(";")[0].trim() !==
            "application/json"
        )
          reject(503);
        const body = await limited(reply.body, 4 * 1024 * 1024, 503);
        const retry = reply.headers.get("retry-after");
        if (reply.status === 429 && /^\d{1,7}$/.test(retry ?? ""))
          res.setHeader("Retry-After", retry);
        res.writeHead(reply.status);
        res.end(body);
      } catch (error) {
        const status = error instanceof BridgeError ? error.status : 503;
        if (!req.complete) {
          res.setHeader("Connection", "close");
          req.resume();
        }
        res.writeHead(status);
        res.end(
          JSON.stringify({
            error:
              status === 401
                ? "unauthorized_service"
                : status === 503
                  ? "unavailable"
                  : "invalid_request",
          }),
        );
      }
    },
  );
  server.maxConnections = 48;
  server.setTimeout(12000, (socket) => socket.destroy());
  return server;
}

if (import.meta.main) {
  try {
    if (process.env.LEECONTIGO_VERCEL_BRIDGE_ENABLED !== "1") throw new Error();
    const server = createVercelBridge({
      token: process.env.LEECONTIGO_IDENTITY_TOKEN,
      teamId: process.env.LEECONTIGO_VERCEL_TEAM_ID,
      projectId: process.env.LEECONTIGO_VERCEL_PROJECT_ID,
    });
    server.on("error", () => {
      console.error("No se pudo iniciar el puente de identidad.");
      process.exitCode = 1;
    });
    server.listen(4791, "127.0.0.1", () =>
      console.info("Puente de identidad listo en loopback."),
    );
    process.once("SIGTERM", () => server.close());
    process.once("SIGINT", () => server.close());
  } catch {
    console.error(
      "Puente de identidad desactivado o sin configuración completa.",
    );
    process.exitCode = 1;
  }
}
