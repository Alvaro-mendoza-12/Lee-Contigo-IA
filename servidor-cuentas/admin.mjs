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
  const schoolActions = new Map([["approve-school-consent", "approve"], ["issue-school-consent", "issue"], ["suspend-school-consent", "suspend"]]);
  if (!(
    (args.length === 1 &&
      ["invite", "recover", "verify-mailbox"].includes(action)) ||
    (args.length === 2 &&
      [
        "erase",
        "revoke-restored",
        "correct-email",
        "grant-operator",
        "revoke-operator",
        "release-unverified",
        "recover-with-key",
        "issue-parent-consent",
      ].concat([...schoolActions.keys()]).includes(action) &&
      args[1] === "--confirm")
  )) {
    throw new Error(
      "Uso: node servidor-cuentas/admin.mjs invite | recover | verify-mailbox | recover-with-key --confirm | release-unverified --confirm | erase --confirm | correct-email --confirm | grant-operator --confirm | revoke-operator --confirm | issue-parent-consent --confirm | approve-school-consent --confirm | issue-school-consent --confirm | suspend-school-consent --confirm | revoke-restored --confirm",
    );
  }
  process.umask(0o077);
  if (
    [
      "correct-email",
      "grant-operator",
      "revoke-operator",
      "release-unverified",
      "recover-with-key",
      "issue-parent-consent",
    ].concat([...schoolActions.keys()]).includes(action) &&
    process.stdin.isTTY
  )
    throw new Error(
      "Uso: esta operación recibe un objeto JSON por entrada estándar.",
    );
  const address = action === "revoke-restored" ? null : await readEmail();
  const accounts = openAccounts(process.env.LEECONTIGO_IDENTITY_DB);
  try {
    if (action === "revoke-restored") accounts.revokeRestoredAccess();
    else if (action === "verify-mailbox")
      process.stdout.write(accounts.issueMailboxProof(address) + "\n");
    else if (action === "recover-with-key")
      process.stdout.write(accounts.recoverWithKey(JSON.parse(address)) + "\n");
    else if (action === "release-unverified")
      accounts.reclaimUnverified(JSON.parse(address));
    else if (action === "issue-parent-consent")
      process.stdout.write(accounts.issueParentConsent(JSON.parse(address)) + "\n");
    else if (schoolActions.has(action)) {
      const result = accounts.manageSchoolConsent(schoolActions.get(action), JSON.parse(address));
      process.stdout.write((typeof result === "string" ? result : JSON.stringify(result)) + "\n");
    }
    else if (action === "erase") accounts.erase(address);
    else if (action === "grant-operator" || action === "revoke-operator") {
      const change = JSON.parse(address);
      accounts.setOperator(
        change.email,
        action === "grant-operator",
        change.operator,
      );
    } else if (action === "correct-email") {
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
