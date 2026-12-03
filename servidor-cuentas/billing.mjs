import { openAccounts, IdentityError } from "./store.mjs";

async function readInput() {
  const chunks = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    size += chunk.length;
    if (size > 4096) throw new IdentityError(400, "invalid_input");
    chunks.push(chunk);
  }
  try {
    const input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!input || typeof input !== "object" || Array.isArray(input))
      throw Error();
    return input;
  } catch {
    throw new IdentityError(400, "invalid_input");
  }
}

try {
  const [action, ...extra] = process.argv.slice(2);
  if (
    extra.length ||
    ![
      "overview",
      "pending",
      "ledger",
      "grant-pilot",
      "revoke-pilot",
      "pilots",
      "suspend",
      "resume",
      "transfer-owner",
    ].includes(action)
  )
    throw new IdentityError(400, "invalid_command");
  process.umask(0o077);
  const input = ["overview", "pending", "ledger", "pilots"].includes(action)
    ? {}
    : await readInput();
  const store = openAccounts(process.env.LEECONTIGO_IDENTITY_DB);
  try {
    let result;
    if (action === "overview") result = store.overview();
    else if (action === "pending") result = store.pendingOrders();
    else if (action === "ledger") result = store.ledger();
    else if (action === "grant-pilot") result = store.grantPilot(input);
    else if (action === "revoke-pilot") result = store.revokePilot(input);
    else if (action === "pilots") result = store.pilots();
    else if (action === "transfer-owner")
      result = store.transferOwner(
        input.workspaceId,
        input.email,
        input.operator,
      );
    else
      result = store.setSuspension(
        input.workspaceId,
        action === "suspend",
        input.operator,
      );
    process.stdout.write(JSON.stringify(result) + "\n");
  } finally {
    store.close();
  }
} catch (error) {
  console.error(
    error instanceof IdentityError ? error.message : "operacion_no_disponible",
  );
  process.exitCode = 1;
}
