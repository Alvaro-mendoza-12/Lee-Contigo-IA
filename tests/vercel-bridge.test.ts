import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import type { AddressInfo } from "node:net";
import {
  createVercelBridge,
  verifyVercelWorkload,
} from "../servidor-cuentas/vercel-bridge.mjs";

const timestamp = 1_800_000_000;
const teamId = "team_EquipoSintetico";
const projectId = "prj_ProyectoSintetico";
const issuer = "https://oidc.vercel.com/novvin";
const key = (kid: string) => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
  });
  return {
    privateKey,
    publicJwk: {
      ...publicKey.export({ format: "jwk" }),
      kty: "RSA",
      kid,
      alg: "RS256",
      use: "sig",
    },
  };
};
const a = key("a"),
  b = key("b");
const claims = {
  iss: issuer,
  aud: "urn:leecontigo:identidad:produccion",
  sub: "owner:novvin:project:lee-contigo-ia:environment:production",
  owner: "novvin",
  project: "lee-contigo-ia",
  environment: "production",
  owner_id: teamId,
  project_id: projectId,
  iat: timestamp,
  nbf: timestamp,
  exp: timestamp + 7200,
};
function token(
  changes: Record<string, unknown> = {},
  header: Record<string, unknown> = {},
  keyPair = a,
) {
  const body = [
    { alg: "RS256", typ: "JWT", kid: keyPair.publicJwk.kid, ...header },
    { ...claims, ...changes },
  ]
    .map((v) => Buffer.from(JSON.stringify(v)).toString("base64url"))
    .join(".");
  return (
    body +
    "." +
    sign("RSA-SHA256", Buffer.from(body), keyPair.privateKey).toString(
      "base64url",
    )
  );
}
const reject401 = (error: unknown) =>
  Boolean(
    error &&
    typeof error === "object" &&
    "status" in error &&
    error.status === 401,
  );
const reject503 = (error: unknown) =>
  Boolean(
    error &&
    typeof error === "object" &&
    "status" in error &&
    error.status === 503,
  );

test("verifica firma RSA y restringe identidad, audiencia exclusiva, tiempo, emisor y método", async () => {
  let jwksReads = 0;
  const check = verifyVercelWorkload(
    { teamId, projectId },
    {
      now: () => timestamp * 1000,
      request: async (url, options) => {
        assert.equal(url, issuer + "/.well-known/jwks");
        assert.equal(options?.redirect, "error");
        jwksReads++;
        return Response.json({ keys: [a.publicJwk] });
      },
    },
  );
  await Promise.all([check(token()), check(token())]);
  assert.equal(jwksReads, 1);
  for (const changes of [
    { sub: "owner:novvin:project:lee-contigo-ia:environment:preview" },
    { iss: "https://oidc.vercel.com" },
    { owner: "otro" },
    { project: "otro" },
    { environment: "preview" },
    { project_id: "prj_ProyectoAlterno" },
    { owner_id: "team_EquipoAlterno" },
    { aud: "https://vercel.com/novvin" },
    { aud: [claims.aud] },
    { iat: timestamp + 60 },
    { nbf: timestamp + 60 },
    { exp: timestamp },
    { exp: timestamp + 86400 },
    { nbf: undefined },
    { iat: null },
    { exp: "9999999999" },
  ])
    await assert.rejects(check(token(changes)), reject401);
  for (const header of [
    { alg: "HS256" },
    { alg: "none" },
    { crit: ["b64"] },
    { jku: "https://example.invalid/keys" },
    { typ: "otro" },
  ])
    await assert.rejects(check(token({}, header)), reject401);
  await assert.rejects(check(token({}, { kid: "a" }, b)), reject401);
  await assert.rejects(check("no-es-un-token"), reject401);
  const signed = token();
  const payload = Buffer.from(
    JSON.stringify({ ...claims, extra: "editado" }),
  ).toString("base64url");
  await assert.rejects(
    check([signed.split(".")[0], payload, signed.split(".")[2]].join(".")),
    reject401,
  );
  assert.equal(jwksReads, 1);
});

test("rota claves, agrupa descargas y cierra el acceso al caducar una caché sin emisor disponible", async () => {
  let clock = timestamp * 1000,
    reads = 0,
    offline = false;
  let keys = [a.publicJwk];
  const check = verifyVercelWorkload(
    { teamId, projectId },
    {
      now: () => clock,
      request: async () => {
        reads++;
        if (offline) throw Error("sin red");
        return Response.json({ keys });
      },
    },
  );
  await check(token());
  keys = [b.publicJwk];
  for (let i = 0; i < 4; i++)
    await assert.rejects(
      check(token({}, { kid: "desconocida" + i })),
      reject401,
    );
  assert.equal(reads, 1);
  clock += 31000;
  await Promise.all([check(token({}, {}, b)), check(token({}, {}, b))]);
  assert.equal(reads, 2);
  await assert.rejects(check(token()), reject401);
  offline = true;
  clock += 301000;
  await assert.rejects(check(token({}, {}, b)), reject503);
  await assert.rejects(check(token({}, {}, b)), reject503);
  assert.equal(reads, 3);
});

test("puente HTTP reenvía solo JSON con la credencial local y conserva estados de cuentas", async (t) => {
  const secret = "5".repeat(64),
    endpoint = "http://127.0.0.1:4782/v1/session";
  const calls: { url: string; headers: Headers; body: string }[] = [];
  let answer = () => Response.json({ subject: "identificador-sintético" });
  const server = createVercelBridge(
    { token: secret, teamId, projectId },
    {
      now: () => timestamp * 1000,
      jwksFetch: async () => Response.json({ keys: [a.publicJwk] }),
      upstreamFetch: async (url, options) => {
        calls.push({
          url: String(url),
          headers: new Headers(options?.headers),
          body: Buffer.from(options?.body as Uint8Array).toString(),
        });
        assert.equal(options?.redirect, "error");
        return answer();
      },
    },
  );
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(
    () =>
      new Promise<void>((resolve, reject) =>
        server.close((err?: Error) => (err ? reject(err) : resolve())),
      ),
  );
  const origin = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  const data = JSON.stringify({ sessionToken: "docencia-sintética" });
  const jwt = token();
  async function post(path: string, body = data, bearer = jwt) {
    return fetch(origin + path, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + bearer,
        "Content-Type": "application/json",
        Cookie: "solo=local",
        "X-Forwarded-Host": "example.invalid",
      },
      body,
    });
  }
  assert.equal((await post("/v1/session", data, "invalido")).status, 401);
  assert.equal((await post("/v1/session", data, secret)).status, 401);
  assert.equal(
    (await post("/v1/session", data, token({ project_id: "prj_OtroProyecto" })))
      .status,
    401,
  );
  assert.equal((await post("/v1/administrar")).status, 404);
  assert.equal((await post("/v1/session?otro=1")).status, 404);
  assert.equal((await fetch(origin + "/v1/session")).status, 405);
  assert.equal((await post("/v1/login", "x".repeat(4097))).status, 413);
  assert.equal((await post("/v1/learning", "x".repeat(65537))).status, 413);
  assert.equal(calls.length, 0);
  const result = await post("/v1/session");
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), { subject: "identificador-sintético" });
  assert.equal(calls[0].url, endpoint);
  assert.equal(calls[0].body, data);
  assert.deepEqual(
    [...calls[0].headers.entries()],
    [
      ["authorization", "Bearer " + secret],
      ["content-type", "application/json"],
    ],
  );
  answer = () => new Response(null, { status: 204 });
  assert.equal((await post("/v1/logout")).status, 204);
  answer = () =>
    Response.json({ error: "invalid_credentials" }, { status: 401 });
  assert.deepEqual(await (await post("/v1/login")).json(), {
    error: "invalid_credentials",
  });
  answer = () =>
    Response.json(
      { error: "rate_limited" },
      {
        status: 429,
        headers: { "Retry-After": "30", "Set-Cookie": "privado=1" },
      },
    );
  const limited = await post("/v1/workspace");
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get("retry-after"), "30");
  assert.equal(limited.headers.get("set-cookie"), null);
  answer = () => new Response("interno", { status: 500 });
  const down = await post("/v1/register");
  assert.equal(down.status, 503);
  assert.deepEqual(await down.json(), { error: "unavailable" });
});
