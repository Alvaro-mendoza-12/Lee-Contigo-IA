import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { chmod, link, mkdir, mkdtemp, rm, stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import { backup, DatabaseSync } from "node:sqlite";

const applicationId = 0x4c434941;
export const archivePattern = /^leecontigo-\d{8}T\d{9}Z-[a-f0-9]{12}\.cms$/;

export function verifyDatabase(file) {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const version = db.prepare("PRAGMA user_version").get().user_version;
    const tables = new Set(
      db
        .prepare("SELECT name FROM sqlite_schema WHERE type='table'")
        .all()
        .map((row) => row.name),
    );
    const required = ["accounts", "codes", "sessions", "rate_limits"];
    if (version >= 2)
      required.push("workspaces", "workspace_members", "learning_profiles");
    if (version >= 3) required.push("workspace_pilots");
    if (version >= 5) required.push("platform_operators");
    if (version >= 6) required.push("adult_registrations","workspace_starter_terms","weekly_workspace_usage","weekly_account_usage");
    if (
      db.prepare("PRAGMA application_id").get().application_id !==
        applicationId ||
      !Number.isSafeInteger(version) ||
      version < 1 ||
      (version >= 7 && !db.prepare("PRAGMA table_info(workspaces)").all().some((column) => column.name === "personal")) ||
      required.some((name) => !tables.has(name)) ||
      db.prepare("PRAGMA integrity_check").get()?.integrity_check !== "ok" ||
      db.prepare("PRAGMA foreign_key_check").get()
    )
      throw new Error("base_invalida");
    return version;
  } finally {
    db.close();
  }
}

function cms(binary, args) {
  return new Promise((done, fail) => {
    const child = spawn(binary, ["cms", ...args], {
      stdio: "ignore",
      windowsHide: true,
    });
    child.once("error", () => fail(new Error("openssl_no_disponible")));
    child.once("close", (code) =>
      code === 0 ? done() : fail(new Error("fallo_criptografico")),
    );
  });
}

export async function createBackup(
  database,
  directory,
  certificate,
  openssl = "openssl",
) {
  const folder = resolve(directory);
  await mkdir(folder, { recursive: true, mode: 0o700 });
  const work = await mkdtemp(join(folder, ".creando-"));
  const clear = join(work, "instantanea.sqlite");
  try {
    const live = new DatabaseSync(database, { readOnly: true });
    try {
      if (
        live.prepare("PRAGMA application_id").get().application_id !==
        applicationId
      )
        throw new Error("base_invalida");
      await backup(live, clear, { rate: 256 });
    } finally {
      live.close();
    }
    const version = verifyDatabase(clear);
    const ciphertext = join(work, "respaldo.cms");
    await cms(openssl, [
      "-encrypt",
      "-binary",
      "-aes-256-gcm",
      "-outform",
      "DER",
      "-in",
      clear,
      "-out",
      ciphertext,
      "-recip",
      certificate,
      "-keyopt",
      "rsa_padding_mode:oaep",
      "-keyopt",
      "rsa_oaep_md:sha256",
    ]);
    await chmod(ciphertext, 0o600);
    const size = (await stat(ciphertext)).size;
    const datetime = new Date().toISOString().replace(/[-:.]/g, "");
    const name =
      "leecontigo-" + datetime + "-" + randomBytes(6).toString("hex") + ".cms";
    // Linking within one filesystem publishes a complete file and never replaces a snapshot.
    await link(ciphertext, join(folder, name));
    return { name, version, bytes: size };
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

export async function restoreBackup(
  ciphertext,
  directory,
  certificate,
  privateKey,
  openssl = "openssl",
) {
  // Requiring a new directory protects the live WAL, earlier restores and concurrent runs.
  const folder = resolve(directory);
  await mkdir(folder, { mode: 0o700 });
  const temporary = join(folder, ".comprobando.sqlite");
  try {
    await cms(openssl, [
      "-decrypt",
      "-binary",
      "-inform",
      "DER",
      "-in",
      ciphertext,
      "-recip",
      certificate,
      "-inkey",
      privateKey,
      "-out",
      temporary,
    ]);
    await chmod(temporary, 0o600);
    const version = verifyDatabase(temporary);
    await link(temporary, join(folder, "cuentas.sqlite"));
    await rm(temporary);
    return { version };
  } catch (error) {
    await rm(folder, { recursive: true, force: true });
    throw error;
  }
}

if (import.meta.main) {
  process.umask(0o077);
  try {
    const [action, ...args] = process.argv.slice(2);
    let result;
    if (action === "crear" && args.length === 3)
      result = await createBackup(...args);
    else if (action === "restaurar" && args.length === 4)
      result = await restoreBackup(...args);
    else throw new Error("argumentos_invalidos");
    console.log(JSON.stringify(result));
  } catch {
    console.error(
      "Operación de respaldo fallida. Verifica destino nuevo, permisos, espacio y material de recuperación.",
    );
    process.exitCode = 1;
  }
}
