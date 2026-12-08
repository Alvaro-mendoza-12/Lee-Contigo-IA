import { defineConfig, devices } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { appUrl, readingState } from "./tests/e2e/helpers/reading-state";

const identity = "http://127.0.0.1:4174";
const token = randomBytes(32).toString("hex");
const database = resolve("output/playwright/identity", randomUUID() + ".sqlite");
if (!process.env.TEST_BASE_URL && !process.env.LEECONTIGO_E2E_ADULT) {
  mkdirSync(resolve("output/playwright/identity"), { recursive: true });
  const fixture = `
    import {openAccounts} from "./servidor-cuentas/store.mjs";
    import {registrationPolicies} from "./servidor-cuentas/registration-policies.mjs";
    const db=openAccounts(process.argv[1]);
    const email="navegador@example.invalid";
    try{
      const account=await db.execute("register",{email,password:"Frase exclusiva para esta ejecución",adult:true,...registrationPolicies,inviteCode:db.issue("invite",email)});
      console.log(JSON.stringify(account));
    }finally{db.close();}
  `;
  const testAccount = JSON.parse(
    execFileSync(
      process.execPath,
      ["--input-type=module", "-e", fixture, database],
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    ),
  );
  process.env.LEECONTIGO_E2E_ADULT = testAccount.sessionToken;
  process.env.LEECONTIGO_E2E_SCOPE = createHash("sha256")
    .update("leecontigo/adult-library/" + testAccount.subject)
    .digest("hex");
}
export default defineConfig({
  testDir: "./tests/e2e",
  outputDir: "./output/playwright/results",
  fullyParallel: true,
  workers: 2,
  expect: { timeout: 10000 },
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: appUrl,
    // The offline worker answers requests itself, which page.route cannot
    // intercept. Specs that test the installable app allow it explicitly.
    serviceWorkers: "block",
    // Most flows represent a returning reader who already opened every story
    // (500 XP, nivel 5). tutorial.spec.ts and xp.spec.ts override this state
    // to verify a real first visit.
    storageState: readingState([
      { name: "tutorial-visto", value: "true" },
      {
        name: "lee-contigo-progreso:" + process.env.LEECONTIGO_E2E_SCOPE,
        value: JSON.stringify({ version: 1, xp: 500, recompensas: [] }),
      },
    ]),
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 1000 },
      },
    },
    {
      name: "mobile",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: process.env.TEST_BASE_URL
    ? undefined
    : [
        {
          command: "node servidor-cuentas/server.mjs",
          url: identity + "/healthz",
          env: {
            LEECONTIGO_IDENTITY_DB: database,
            LEECONTIGO_IDENTITY_PORT: "4174",
            LEECONTIGO_IDENTITY_TOKEN: token,
          },
        },
        {
          command:
            "node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 4173",
          url: appUrl,
          timeout: 60000,
          env: {
            LEECONTIGO_IDENTITY_ORIGIN: identity,
            LEECONTIGO_APP_ORIGIN: appUrl,
            LEECONTIGO_IDENTITY_TOKEN: token,
            LEECONTIGO_LOOPBACK_PREVIEW: "1",
            VERCEL: "0",
            AI_GATEWAY_API_KEY: "",
            VERCEL_OIDC_TOKEN: "",
            OPENROUTER_API_KEYS: "[]",
            OPENROUTER_API_KEYS_ADDITIONAL: "[]",
            CLOUDFLARE_API_TOKEN: "",
          },
        },
      ],
});
