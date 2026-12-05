import { appendFile } from "node:fs/promises";
import { basename, dirname, resolve } from "node:path";
import { identityServer } from "../../../servidor-cuentas/server.mjs";
import { IdentityError, openAccounts } from "../../../servidor-cuentas/store.mjs";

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
const failedRegistrations = new Set();

async function record(to, notice) {
  const address = /^([a-z0-9-]+)@example\.invalid$/.exec(to);
  if (!address)
    throw new Error("El buzón de pruebas solo acepta direcciones ficticias.");
  await appendFile(
    database + ".mail-" + address[1],
    JSON.stringify({ to, ...notice }) + "\n",
    { mode: 0o600 },
  );
}

const deliver = Object.assign(
  async (to, registrationCode, spaceCode) => {
    await record(to, {
      purpose: "invite",
      registrationCode,
      spaceCode,
      delivered: true,
    });
  },
  {
    async accountNotice(to, purpose, code) {
      const rejected =
        purpose === "verify" &&
        to.startsWith("fallo-verificacion-") &&
        !rejectedVerificationRecipients.has(to);
      if (rejected) rejectedVerificationRecipients.add(to);
      await record(to, { purpose, code, delivered: !rejected });
      if (rejected) throw new Error("Fallo de entrega simulado.");
    },
  },
);

const accounts = openAccounts(database, Date.now, deliver);
const server = identityServer({
  ...accounts,
  execute(action, body) {
    if (
      action === "register" &&
      /^fallo-registro-[a-z0-9-]+@example\.invalid$/.test(body?.email) &&
      !failedRegistrations.has(body.email)
    ) {
      failedRegistrations.add(body.email);
      throw new IdentityError(503, "unavailable");
    }
    return accounts.execute(action, body);
  },
}, process.env.LEECONTIGO_IDENTITY_TOKEN);
server.once("close", () => accounts.close());
process.once("SIGINT", () => server.close());
process.once("SIGTERM", () => server.close());
server.listen(3958, "127.0.0.1");
