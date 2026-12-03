import test from "node:test";
import assert from "node:assert/strict";
import {
  adultAuthConfig,
  authenticateAdult,
  issueAdultSession,
  sessionSeconds,
  verifyAdultSession,
} from "../lib/adult-auth.ts";

const env = {
  LEECONTIGO_AUTH_ORIGIN: "https://provider.example",
  LEECONTIGO_APP_ORIGIN: "https://reading.example",
  LEECONTIGO_SESSION_SECRET: "ac".repeat(32),
  LEECONTIGO_BETA_INVITATIONS: " familia@example.org , DOCENTE@EXAMPLE.ORG ",
  NODE_ENV: "production",
};
const config = adultAuthConfig(env)!;
const credentials = {
  email: "familia@example.org",
  password: "una-clave-de-prueba",
  secondFactor: "",
};
const id = "a7598d35-da35-43f1-8d18-75c355fae3ea";
const temporaryCookie = "__Secure-novvin-web-session=" + "z".repeat(64);

test("rechaza configuración incompleta, transporte inseguro y listas ambiguas", () => {
  for (const invalid of [
    { LEECONTIGO_APP_ORIGIN: "https://example.org/otra" },
    { LEECONTIGO_AUTH_ORIGIN: "https://persona@example.org" },
    { LEECONTIGO_AUTH_ORIGIN: "http://127.0.0.1:3300" },
    { LEECONTIGO_SESSION_SECRET: "corta" },
    { LEECONTIGO_BETA_INVITATIONS: "" },
    { LEECONTIGO_BETA_INVITATIONS: "*,correo@example.org" },
  ]) {
    assert.equal(adultAuthConfig({ ...env, ...invalid }), null);
  }
  assert.equal(config.invited.has("docente@example.org"), true);
  assert.equal(config.openAccess, false);
  assert.equal(
    adultAuthConfig({ ...env, LEECONTIGO_BETA_INVITATIONS: "*" })?.openAccess,
    true,
  );
});

test("la cookie firmada caduca, oculta la identidad original y se invalida al cambiar de piloto", () => {
  const now = Date.parse("2026-01-01T00:00Z");
  const token = issueAdultSession(id, config, now);
  assert.equal(token.includes(id), false);
  const session = verifyAdultSession(token, config, now);
  assert.match(session?.subject || "", /^[A-Za-z0-9_-]{43}$/);
  assert.equal(
    verifyAdultSession(token, config, now + sessionSeconds * 1000),
    null,
  );
  assert.equal(
    verifyAdultSession(token.slice(0, -2) + "!!", config, now),
    null,
  );
  const changed = [env.LEECONTIGO_BETA_INVITATIONS + ",otro@example.org", "*"];
  for (const invitations of changed) {
    assert.equal(
      verifyAdultSession(
        token,
        adultAuthConfig({ ...env, LEECONTIGO_BETA_INVITATIONS: invitations })!,
        now,
      ),
      null,
    );
  }
  const otherApp = adultAuthConfig({
    ...env,
    LEECONTIGO_APP_ORIGIN: "https://otro.example",
  })!;
  assert.equal(verifyAdultSession(token, otherApp, now), null);
});

test("el acceso web cumple el contrato de Novvin y revoca la sesión social antes de autorizar", async () => {
  for (const factor of ["123456", "codigo-de-respaldo"]) {
    const calls: { url: string; init: RequestInit }[] = [];
    const simulated: typeof fetch = async (url, options = {}) => {
      calls.push({ url: String(url), init: options });
      if (options.method === "DELETE")
        return Response.json({ ok: true, revoked: true });
      return Response.json(
        { user: { id, email: credentials.email }, accessToken: "temporal" },
        {
          headers: [
            ["set-cookie", "otra-cookie=ignorada; Path=/"],
            ["set-cookie", temporaryCookie + "; HttpOnly; Secure"],
          ],
        },
      );
    };
    assert.deepEqual(
      await authenticateAdult(
        config,
        { ...credentials, secondFactor: factor },
        simulated,
      ),
      { ok: true, providerId: id },
    );
    assert.equal(calls.length, 2);
    assert.equal(calls[0].url, env.LEECONTIGO_AUTH_ORIGIN + "/v1/auth/login");
    assert.equal(
      calls[1].url,
      env.LEECONTIGO_AUTH_ORIGIN + "/v1/auth/web-session",
    );
    const fields = JSON.parse(String(calls[0].init.body));
    assert.equal(fields.client, "web");
    assert.equal(
      fields[factor === "123456" ? "totpCode" : "backupCode"],
      factor,
    );
    for (const call of calls) {
      assert.equal(
        new Headers(call.init.headers).get("origin"),
        env.LEECONTIGO_APP_ORIGIN,
      );
      assert.equal(
        new Headers(call.init.headers).get("x-novvin-web-session"),
        "web-v1",
      );
      assert.equal(call.init.redirect, "error");
      assert.equal(call.init.cache, "no-store");
    }
    assert.equal(
      new Headers(calls[1].init.headers).get("cookie"),
      temporaryCookie,
    );
    assert.equal(calls[1].init.body, undefined);
  }
});

test("un correo sin invitación recibe el mismo rechazo que credenciales inválidas", async () => {
  let calls = 0;
  const invalid: typeof fetch = async () => {
    calls++;
    return Response.json({}, { status: 401 });
  };
  const credentialError = await authenticateAdult(config, credentials, invalid);
  assert.deepEqual(credentialError, { ok: false, reason: "credentials" });
  assert.deepEqual(
    await authenticateAdult(
      config,
      { ...credentials, email: "otro@example.org" },
      invalid,
    ),
    credentialError,
  );
  assert.equal(calls, 1);
});

test("no concede acceso al pedir segundo factor, bloquear el origen, agotar intentos o fallar el cierre", async () => {
  const cases = [
    [401, { requiresTwoFactor: true }, "factor"],
    [403, { error: "UNTRUSTED_WEB_SESSION_REQUEST" }, "unavailable"],
    [429, {}, "limit"],
    [409, { migrationToken: "privado" }, "account"],
  ] as const;
  for (const [status, body, reason] of cases) {
    assert.deepEqual(
      await authenticateAdult(config, credentials, async () =>
        Response.json(body, { status }),
      ),
      { ok: false, reason },
    );
  }
  const noRevocation: typeof fetch = async (_url, options) =>
    options?.method === "DELETE"
      ? Response.json({ ok: true, revoked: false })
      : Response.json(
          { user: { id }, accessToken: "temporal" },
          { headers: { "set-cookie": temporaryCookie } },
        );
  assert.deepEqual(await authenticateAdult(config, credentials, noRevocation), {
    ok: false,
    reason: "unavailable",
  });
  assert.deepEqual(
    await authenticateAdult(config, credentials, async () => {
      throw Error("timeout");
    }),
    { ok: false, reason: "unavailable" },
  );
});
