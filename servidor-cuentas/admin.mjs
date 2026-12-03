import { createInterface } from "node:readline/promises";
import { IdentityError, openAccounts } from "./store.mjs";

async function readEmail() {
  if (process.stdin.isTTY) {
    const input = createInterface({
      input: process.stdin,
      output: process.stderr,
    });
    try {
      return await input.question("Correo de la persona adulta: ");
    } finally {
      input.close();
    }
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    size += chunk.length;
    if (size > 1024) throw new Error("Entrada demasiado larga.");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8").trim();
}

try {
  const args = process.argv.slice(2);
  const action = args[0];
  if (!(
    (args.length === 1 && ["invite", "recover"].includes(action)) ||
    (args.length === 2 &&
      ["erase", "revoke-restored", "correct-email"].includes(action) &&
      args[1] === "--confirm")
  )) {
    throw new Error(
      "Uso: node servidor-cuentas/admin.mjs invite | recover | erase --confirm | correct-email --confirm | revoke-restored --confirm",
    );
  }
  process.umask(0o077);
  if (action === "correct-email" && process.stdin.isTTY)
    throw new Error(
      "Uso: correct-email --confirm recibe un objeto JSON por entrada estándar.",
    );
  const address = action === "revoke-restored" ? null : await readEmail();
  const accounts = openAccounts(process.env.LEECONTIGO_IDENTITY_DB);
  try {
    if (action === "revoke-restored") accounts.revokeRestoredAccess();
    else if (action === "erase") accounts.erase(address);
    else if (action === "correct-email") {
      const pair = JSON.parse(address);
      accounts.correctEmail(pair.previous, pair.next);
    } else process.stdout.write(accounts.issue(action, address) + "\n");
  } finally {
    accounts.close();
  }
} catch (error) {
  const usage = error.message.startsWith("Uso:");
  console.error(
    usage
      ? error.message
      : error instanceof IdentityError
        ? "La operación no está disponible para ese correo."
        : "No se pudo completar la operación. Revisa la ruta y los permisos de la base dedicada.",
  );
  process.exitCode = 1;
}
