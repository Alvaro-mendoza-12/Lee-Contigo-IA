import { randomBytes, randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { loadEnvConfig } from "@next/env";
import { defineConfig } from "@playwright/test";

const app = "http://127.0.0.1:3947";
const identity = "http://127.0.0.1:3948";
loadEnvConfig(process.cwd(), true);
const directory = path.resolve("test-results/cuentas-db");
mkdirSync(directory, { recursive: true });
const database = (process.env.LEECONTIGO_E2E_DB ??= path.join(
  directory,
  randomUUID() + ".sqlite",
));
if (path.dirname(path.resolve(database)) !== directory)
  throw new Error(
    "La base de prueba debe estar dentro de test-results/cuentas-db.",
  );
const identityToken = randomBytes(32).toString("hex");
const offline = Object.fromEntries(
  Object.keys(process.env)
    .filter((key) => key.startsWith("OPENROUTER_API_KEY"))
    .map((key) => [key, ""]),
);

export default defineConfig({
  testDir: "./tests/integration",
  // The private identity service admits two simultaneous password derivations.
  workers: 2,
  outputDir: "./test-results/cuenta",
  timeout: 100_000,
  expect: { timeout: 30_000 },
  use: { baseURL: app, browserName: "chromium" },
  webServer: [
    {
      command: "node servidor-cuentas/server.mjs",
      url: identity + "/healthz",
      env: {
        LEECONTIGO_IDENTITY_DB: database,
        LEECONTIGO_IDENTITY_PORT: "3948",
        LEECONTIGO_IDENTITY_TOKEN: identityToken,
        LEECONTIGO_SENDMAIL_PATH: "",
        LEECONTIGO_MAIL_FROM: "",
        LEECONTIGO_SELF_SERVICE_MAIL: "",
      },
    },
    {
      command:
        "node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3947",
      url: app + "/cuenta",
      timeout: 120_000,
      env: {
        ...offline,
        OPENROUTER_API_KEYS: "[]",
        AI_GATEWAY_API_KEY: "",
        CLOUDFLARE_API_TOKEN: "",
        VERCEL_OIDC_TOKEN: "",
        VERCEL: "0",
        LEECONTIGO_IDENTITY_ORIGIN: identity,
        LEECONTIGO_APP_ORIGIN: app,
        LEECONTIGO_IDENTITY_TOKEN: identityToken,
      },
    },
  ],
});
