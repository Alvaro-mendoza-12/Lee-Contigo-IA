import { appendFile } from "node:fs/promises";
import { basename, dirname, resolve } from "node:path";
import { identityServer } from "../../../servidor-cuentas/server.mjs";
import { openAccounts } from "../../../servidor-cuentas/store.mjs";

const database = process.env.LEECONTIGO_IDENTITY_DB;
if (
  !database ||
  database !== process.env.LEECONTIGO_E2E_MAIL_DB ||
  dirname(resolve(database)) !== resolve("test-results/cuentas-db") ||
  !/^correo-[0-9a-f-]{36}\.sqlite$/i.test(basename(database)) ||
  process.env.LEECONTIGO_IDENTITY_PORT !== "3958"
)
  throw new Error("El buzón ficticio requiere la base y el puerto de pruebas.");

const rejectedVerificationRecipients = new Set();

const deliver = Object.assign(
  async () => {
    throw new Error("Este buzón de pruebas solo acepta avisos de cuenta.");
  },
  {
    async accountNotice(to, purpose, code) {
      if (!to.endsWith("@example.invalid"))
        throw new Error(
          "El buzón de pruebas solo acepta direcciones ficticias.",
        );
      const rejected =
        purpose === "verify" &&
        to.startsWith("fallo-verificacion-") &&
        !rejectedVerificationRecipients.has(to);
      if (rejected) rejectedVerificationRecipients.add(to);
      await appendFile(
        database + ".mail",
        JSON.stringify({ to, purpose, code, delivered: !rejected }) + "\n",
        { mode: 0o600 },
      );
      if (rejected) throw new Error("Fallo de entrega simulado.");
    },
  },
);

const accounts = openAccounts(database, Date.now, deliver);
const server = identityServer(accounts, process.env.LEECONTIGO_IDENTITY_TOKEN);
server.once("close", () => accounts.close());
process.once("SIGINT", () => server.close());
process.once("SIGTERM", () => server.close());
server.listen(3958, "127.0.0.1");
