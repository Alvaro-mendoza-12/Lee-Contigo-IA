import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { identityServer } from "./server.mjs";
import { openAccounts } from "./store.mjs";

// Both services listen only on this computer. The shared credential lasts one run.
const root = resolve(import.meta.dirname, "..");
const database = resolve(import.meta.dirname, "lectura-local.sqlite");
const accounts = openAccounts(database);
const credential = randomBytes(32).toString("hex");
const identity = identityServer(accounts, credential);
const prune = setInterval(() => accounts.prune(), 60_000).unref();
identity.once("close", () => {
  clearInterval(prune);
  accounts.close();
});

identity.listen(0, "127.0.0.1", () => {
  const { port } = identity.address();
  const app = spawn(
    process.execPath,
    [
      resolve(root, "node_modules/next/dist/bin/next"),
      "dev",
      "--hostname",
      "127.0.0.1",
      "--port",
      "4238",
    ],
    {
      cwd: root,
      stdio: "inherit",
      env: {
        ...process.env,
        LEECONTIGO_APP_ORIGIN: "http://127.0.0.1:4238",
        LEECONTIGO_IDENTITY_ORIGIN: `http://127.0.0.1:${port}`,
        LEECONTIGO_IDENTITY_TOKEN: credential,
      },
    },
  );
  app.once("error", () => {
    console.error(
      "No se pudo iniciar Next. Instala las dependencias con npm ci.",
    );
    process.exitCode = 1;
    identity.close();
  });
  app.once("exit", (code) => {
    process.exitCode = code ?? 0;
    identity.close();
  });
  process.once("SIGINT", () => app.kill());
  process.once("SIGTERM", () => app.kill());
});
