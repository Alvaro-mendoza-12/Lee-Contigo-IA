import { randomBytes, randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { loadEnvConfig } from "@next/env";
import { defineConfig } from "@playwright/test";

loadEnvConfig(process.cwd(), true);
const directory = path.resolve("test-results/cuentas-db");
mkdirSync(directory, { recursive: true });
const offline = Object.fromEntries(
  Object.keys(process.env)
    .filter((key) => key.startsWith("OPENROUTER_API_KEY"))
    .map((key) => [key, ""]),
);
const mailSpec = "**/correo-autoservicio.spec.ts";
const consentSpec = "**/consentimiento-parental.spec.ts";

export function adultTestConfig(mode: "adult" | "mail" | "consent" = "adult") {
  const fakeMail = mode === "mail";
  const consent = mode === "consent";
  const appPort = fakeMail ? 3957 : consent ? 3967 : 3947;
  const identityPort = appPort + 1;
  const app = "http://127.0.0.1:" + appPort;
  const identity = "http://127.0.0.1:" + identityPort;
  const database = fakeMail
    ? (process.env.LEECONTIGO_E2E_MAIL_DB ??= path.join(
        directory,
        "correo-" + randomUUID() + ".sqlite",
      ))
    : (process.env.LEECONTIGO_E2E_DB ??= path.join(
        directory,
        randomUUID() + ".sqlite",
      ));
  if (path.dirname(path.resolve(database)) !== directory)
    throw new Error(
      "La base de prueba debe estar dentro de test-results/cuentas-db.",
    );
  const identityToken = randomBytes(32).toString("hex");

  return defineConfig({
    testDir: "./tests/integration",
    testMatch: fakeMail ? mailSpec : consent ? consentSpec : undefined,
    testIgnore: mode === "adult" ? [mailSpec, consentSpec] : undefined,
    // The private identity service admits two simultaneous password derivations.
    workers: 2,
    outputDir: consent
      ? "./test-results/cuenta-consentimiento"
      : fakeMail
        ? "./test-results/cuenta-correo"
        : "./test-results/cuenta",
    timeout: 100_000,
    expect: { timeout: 30_000 },
    use: { baseURL: app, browserName: "chromium" },
    webServer: [
      {
        command: fakeMail
          ? "node tests/integration/helpers/identity-fake-mail.mjs"
          : "node servidor-cuentas/server.mjs",
        url: identity + "/healthz",
        env: {
          LEECONTIGO_IDENTITY_DB: database,
          LEECONTIGO_IDENTITY_PORT: String(identityPort),
          LEECONTIGO_IDENTITY_TOKEN: identityToken,
          LEECONTIGO_SENDMAIL_PATH: "",
          LEECONTIGO_MAIL_FROM: "",
          LEECONTIGO_SMTP_ENABLED: "0",
          LEECONTIGO_SELF_SERVICE_MAIL: "",
          LEECONTIGO_REAL_READERS_ENABLED: consent ? "1" : "0",
          LEECONTIGO_SCHOOL_READERS_ENABLED: consent ? "1" : "0",
          LEECONTIGO_OPERATIONS_STATUS_FILE: database + ".salud",
        },
      },
      {
        command:
          "node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port " +
          appPort,
        url: app + "/cuenta",
        timeout: 120_000,
        env: {
          ...offline,
          OPENROUTER_API_KEYS: "[]",
          AI_GATEWAY_API_KEY: "",
          CLOUDFLARE_API_TOKEN: "",
          VERCEL_OIDC_TOKEN: "",
          VERCEL: "0",
          LEECONTIGO_VERCEL_IDENTITY_ORIGIN: "",
          VERCEL_PROJECT_ID: "",
          LEECONTIGO_IDENTITY_ORIGIN: identity,
          LEECONTIGO_APP_ORIGIN: app,
          LEECONTIGO_IDENTITY_TOKEN: identityToken,
        },
      },
    ],
  });
}

export default adultTestConfig();
