import test from "node:test";
import assert from "node:assert/strict";
import {
  adultAuthConfig,
  callIdentity,
  canonicalAccountUrl,
  requiresPasswordChange,
  sessionFromResponse,
  validSessionToken,
} from "../lib/adult-auth.ts";

const env = {
  LEECONTIGO_IDENTITY_ORIGIN: "https://cuentas.example",
  LEECONTIGO_APP_ORIGIN: "https://lectura.example",
  LEECONTIGO_IDENTITY_TOKEN: "ac".repeat(32),
  NODE_ENV: "production",
};
const config = adultAuthConfig(env)!;

test("los accesos de producción en un alias vuelven al dominio de cuentas configurado", () => {
  const production = { ...config, token: null };
  const query = {
    accion: "alta",
    tipo: "personal",
    destino: "biblioteca",
    redirect: "https://otro.example",
  };
  assert.equal(
    canonicalAccountUrl(production, "despliegue.vercel.app", query),
    "https://lectura.example/cuenta?accion=alta&tipo=personal&destino=biblioteca",
  );
  assert.equal(canonicalAccountUrl(production, "LECTURA.EXAMPLE", query), null);
  assert.equal(canonicalAccountUrl(config, "localhost:4239", query), null);
  assert.equal(canonicalAccountUrl(null, "despliegue.vercel.app", query), null);
});

test("acepta únicamente un origen seguro del servicio y una clave dedicada", () => {
  for (const invalid of [
    { LEECONTIGO_APP_ORIGIN: "http://localhost:3000" },
    { LEECONTIGO_APP_ORIGIN: "https://example.org/otra" },
    { LEECONTIGO_IDENTITY_ORIGIN: "https://persona@example.org" },
    { LEECONTIGO_IDENTITY_ORIGIN: "http://192.0.2.1" },
    { LEECONTIGO_IDENTITY_TOKEN: "" },
    { LEECONTIGO_IDENTITY_TOKEN: "corta" },
  ])
    assert.equal(adultAuthConfig({ ...env, ...invalid }), null);
  assert.equal(
    adultAuthConfig({
      ...env,
      LEECONTIGO_IDENTITY_ORIGIN: "http://127.0.0.1:4782",
    })?.identityOrigin,
    "http://127.0.0.1:4782",
  );
});

test("el modo de vista privada admite HTTP exclusivamente en loopback", () => {
  const preview = { ...env, LEECONTIGO_LOOPBACK_PREVIEW: "1" };
  assert.equal(
    adultAuthConfig({
      ...preview,
      LEECONTIGO_APP_ORIGIN: "http://localhost:4239",
    })?.appOrigin,
    "http://localhost:4239",
  );
  assert.equal(
    adultAuthConfig({
      ...preview,
      LEECONTIGO_APP_ORIGIN: "http://escuela.example",
    }),
    null,
  );
});

test("solo acepta una sesión opaca y el identificador público estable del adulto", () => {
  const subject = "12345678-1234-4123-8123-1234567890ab";
  assert.deepEqual(
    sessionFromResponse({ subject, email: "adulto@example.test" }),
    { subject },
  );
  assert.equal(sessionFromResponse({ subject: "xxx" }), null);
  assert.equal(validSessionToken("a".repeat(43)), true);
  assert.equal(validSessionToken("a".repeat(42)), false);
  assert.equal(validSessionToken("x".repeat(42) + "."), false);
});

test("solo la marca exacta del servicio obliga a cambiar la contraseña temporal", () => {
  const subject = "00000000-0000-4000-8000-000000000000";
  assert.equal(requiresPasswordChange({ subject, passwordChangeRequired: true }), true);
  for (const value of [
    { subject },
    { subject, passwordChangeRequired: "true" },
    { subject, passwordChangeRequired: 1 },
    null,
    "passwordChangeRequired",
  ])
    assert.equal(requiresPasswordChange(value), false);
  // The flag does not change the public session shape.
  assert.deepEqual(sessionFromResponse({ subject, passwordChangeRequired: true }), { subject });
});

test("el cliente servidor usa POST con clave dedicada, omite cookies y rechaza redirecciones", async () => {
  const token = "x".repeat(43);
  let called = false;
  const simulated: typeof fetch = async (url, options) => {
    called = true;
    assert.equal(url, env.LEECONTIGO_IDENTITY_ORIGIN + "/v1/session");
    assert.equal(
      new Headers(options?.headers).get("authorization"),
      "Bearer " + config.token,
    );
    assert.equal(new Headers(options?.headers).has("cookie"), false);
    assert.equal(options?.method, "POST");
    assert.equal(options?.redirect, "error");
    assert.equal(options?.credentials, "omit");
    assert.equal(options?.cache, "no-store");
    assert.deepEqual(JSON.parse(String(options?.body)), {
      sessionToken: token,
    });
    return Response.json({ subject: "12345678-1234-4123-8123-1234567890ab" });
  };
  const response = await callIdentity(
    config,
    "session",
    { sessionToken: token },
    simulated,
  );
  assert.equal(response.status, 200);
  assert.equal(called, true);
});

test("una caída de identidad impide autorizar y no expone detalles internos", async () => {
  const response = await callIdentity(config, "login", {}, async () => {
    throw Error("internal failure");
  });
  assert.equal(response.status, 503);
  assert.equal(await response.text(), "");
});

test("Vercel usa la identidad del proyecto en cada operación de producción", async () => {
  const deployed = {
    VERCEL_ENV: "production",
    VERCEL_PROJECT_PRODUCTION_URL: "lectura.vercel.app",
    LEECONTIGO_VERCEL_IDENTITY_ORIGIN: "https://lectura-piloto.example",
  };
  const settings = adultAuthConfig(deployed)!;
  assert.equal(settings.appOrigin, "https://lectura.vercel.app");
  assert.equal(settings.token, null);
  assert.equal(adultAuthConfig({ ...deployed, VERCEL_ENV: "preview" }), null);
  assert.equal(
    adultAuthConfig({
      ...deployed,
      LEECONTIGO_VERCEL_IDENTITY_ORIGIN: "http://127.0.0.1:4782",
    }),
    null,
  );
  let calls = 0;
  for (const operation of ["session", "logout"] as const) {
    const response = await callIdentity(
      settings,
      operation,
      {},
      async (url, options) => {
        assert.equal(
          url,
          `${deployed.LEECONTIGO_VERCEL_IDENTITY_ORIGIN}/v1/${operation}`,
        );
        assert.equal(
          new Headers(options?.headers).get("authorization"),
          "Bearer workload-" + calls,
        );
        return Response.json({});
      },
      async (options) => {
        assert.equal(options?.audience, "urn:leecontigo:identidad:produccion");
        return "workload-" + ++calls;
      },
    );
    assert.equal(response.status, 200);
  }
  assert.equal(calls, 2);
  const failure = await callIdentity(
    settings,
    "session",
    {},
    () => {
      assert.fail("No debe contactar con el servidor sin identidad");
    },
    async () => {
      throw new Error("sin identidad");
    },
  );
  assert.equal(failure.status, 503);
});

test("solo la producción del proyecto autorizado activa el puente publicado", () => {
  const runtime = {
    VERCEL_ENV: "production",
    VERCEL_PROJECT_ID: "prj_mNL0yfPIp4mT4lOdkrTC2lubRPSa",
    VERCEL_PROJECT_PRODUCTION_URL: "lee-contigo-ia-tau.vercel.app",
  };
  assert.equal(
    adultAuthConfig(runtime)?.identityOrigin,
    "https://leecontigo-cuentas.tail9b267c.ts.net",
  );
  assert.equal(adultAuthConfig({ ...runtime, VERCEL_ENV: "preview" }), null);
  assert.equal(
    adultAuthConfig({ ...runtime, VERCEL_PROJECT_ID: "prj_otro" }),
    null,
  );
  assert.equal(
    adultAuthConfig({
      ...runtime,
      LEECONTIGO_VERCEL_IDENTITY_ORIGIN: "disabled",
    }),
    null,
  );
});
