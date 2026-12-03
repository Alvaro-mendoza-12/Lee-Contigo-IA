import { randomBytes } from "node:crypto";
import { loadEnvConfig } from "@next/env";
import { defineConfig } from "@playwright/test";

const app = "http://127.0.0.1:3947";
const provider = "http://127.0.0.1:3948";
loadEnvConfig(process.cwd(), true);
const offline = Object.fromEntries(
  Object.keys(process.env)
    .filter((key) => key.startsWith("OPENROUTER_API_KEY"))
    .map((key) => [key, ""]),
);

export default defineConfig({
  testDir: "./tests/integration",
  outputDir: "./test-results/cuenta",
  timeout: 90_000,
  expect: { timeout: 30_000 },
  use: { baseURL: app, browserName: "chromium" },
  webServer: [
    {
      command: "node tests/integration/novvin-fixture.mjs",
      url: provider + "/ready",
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
        LEECONTIGO_AUTH_ORIGIN: provider,
        LEECONTIGO_APP_ORIGIN: app,
        LEECONTIGO_SESSION_SECRET: randomBytes(32).toString("hex"),
        LEECONTIGO_BETA_INVITATIONS: "prueba@example.test",
      },
    },
  ],
});
