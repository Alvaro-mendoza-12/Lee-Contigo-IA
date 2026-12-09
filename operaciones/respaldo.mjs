import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { constants, createWriteStream } from "node:fs";
import {
  chmod,
  link,
  lstat,
  mkdir,
  mkdtemp,
  open,
  realpath,
  rm,
  rmdir,
  stat,
} from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { backup, DatabaseSync } from "node:sqlite";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";

const applicationId = 0x4c434941;
export const archivePattern = /^leecontigo-\d{8}T\d{9}Z-[a-f0-9]{12}\.cms$/;
const encryptedCmsType = Buffer.from("060b2a864886f70d0109100117", "hex");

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
    if (version >= 8) required.push("account_policy_acceptances");
    if (version >= 9) required.push("account_welcomes");
    if (version >= 10) required.push("parent_consent_codes", "parent_consents");
    if (version >= 11) required.push("school_consent_approvals", "school_consent_codes", "school_consents");
    if (version >= 12) required.push("reading_week_observations");
    if (version >= 13) required.push("workshop_assignments");
    if (version >= 14) required.push("reading_task_answers");
    if (version >= 15) required.push("reading_follow_ups");
    if (version >= 16) required.push("reading_follow_up_observations");
    if (version >= 17) required.push("workshop_observations");
    if (version >= 18) required.push("reading_follow_up_locations");
    if (version >= 20) required.push("account_temporary_passwords", "reader_credentials");
    const columns = (table) =>
      new Set(db.prepare("PRAGMA table_info(" + table + ")").all().map((column) => column.name));
    if (
      db.prepare("PRAGMA application_id").get().application_id !==
        applicationId ||
      !Number.isSafeInteger(version) ||
      version < 1 ||
      (version >= 7 && !db.prepare("PRAGMA table_info(workspaces)").all().some((column) => column.name === "personal")) ||
      (version >= 19 &&
        !db.prepare("PRAGMA table_info(learning_materials)").all().some(
          (column) => column.name === "format" && column.type === "TEXT",
        )) ||
      (version >= 20 &&
        (!columns("account_temporary_passwords").has("subject") ||
          ["profile_id", "username", "salt", "password_hash", "set_by"].some(
            (name) => !columns("reader_credentials").has(name),
          ))) ||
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

async function openRegularFile(path) {
  const entry = await lstat(path, { bigint: true });
  if (!entry.isFile()) throw new Error("archivo_invalido");
  const flags =
    constants.O_RDONLY |
    (constants.O_NOFOLLOW ?? 0) |
    (constants.O_NONBLOCK ?? 0);
  const file = await open(path, flags);
  try {
    const info = await file.stat({ bigint: true });
    if (!info.isFile() || info.dev !== entry.dev || info.ino !== entry.ino)
      throw new Error("archivo_invalido");
    return { file, info };
  } catch (error) {
    await file.close();
    throw error;
  }
}

async function verifyEncryptedHeader(file, size) {
  const header = Buffer.alloc(8 + encryptedCmsType.length);
  const { bytesRead } = await file.read(header, 0, header.length, 0);
  // The outer DER sequence contains the AuthEnvelopedData content type.
  const lengthBytes = header[1] >= 0x80 ? header[1] & 0x7f : 0;
  const typeStart = 2 + lengthBytes;
  if (
    header[0] !== 0x30 ||
    header[1] === 0x80 ||
    lengthBytes > 6 ||
    bytesRead < typeStart + encryptedCmsType.length ||
    !header
      .subarray(typeStart, typeStart + encryptedCmsType.length)
      .equals(encryptedCmsType)
  )
    throw new Error("copia_no_cifrada");
  const length = lengthBytes ? header.readUIntBE(2, lengthBytes) : header[1];
  if (BigInt(typeStart + length) !== size) throw new Error("copia_no_cifrada");
}

async function fileDigest(path) {
  const { file } = await openRegularFile(path);
  try {
    const hash = createHash("sha256");
    for await (const chunk of file.createReadStream()) hash.update(chunk);
    return hash.digest("hex");
  } finally {
    await file.close();
  }
}

export async function custodyBackup(
  ciphertext,
  directory,
  openssl = "openssl",
) {
  return copyCustody(ciphertext, await realpath(resolve(directory)), openssl);
}

// Keep writes relative to the process's verified, mounted working directory.
export async function custodyInWorkingDirectory(ciphertext, openssl = "openssl") {
  return copyCustody(ciphertext, ".", openssl);
}

async function copyCustody(ciphertext, destination, openssl) {
  const name = basename(ciphertext);
  if (!archivePattern.test(name)) throw new Error("nombre_de_copia_invalido");
  const source = await realpath(dirname(resolve(ciphertext)));
  const [from, to] = await Promise.all([
    stat(source, { bigint: true }),
    stat(destination, { bigint: true }),
  ]);
  if (
    !to.isDirectory() ||
    source === destination ||
    (from.dev === to.dev && from.ino !== 0n && from.ino === to.ino)
  )
    throw new Error("destino_de_custodia_invalido");

  const { file, info } = await openRegularFile(join(source, name));
  try {
    await verifyEncryptedHeader(file, info.size);
    const work = await mkdtemp(join(destination, ".custodiando-"));
    const temporary = join(work, name);
    try {
      const hash = createHash("sha256");
      const observe = new Transform({
        transform(chunk, _, callback) {
          hash.update(chunk);
          callback(null, chunk);
        },
      });
      await pipeline(
        file.createReadStream({ start: 0 }),
        observe,
        createWriteStream(temporary, { flags: "wx", mode: 0o600 }),
      );
      const sha256 = hash.digest("hex");
      if (
        (await stat(temporary, { bigint: true })).size !== info.size ||
        (await fileDigest(temporary)) !== sha256
      )
        throw new Error("copia_de_custodia_alterada");
      await cms(openssl, ["-cmsout", "-noout", "-inform", "DER", "-in", temporary]);
      const saved = await open(temporary, "r+");
      try {
        await saved.sync();
      } finally {
        await saved.close();
      }

      const target = join(destination, name);
      let status = "copiada";
      try {
        await link(temporary, target);
      } catch (error) {
        if (error?.code !== "EEXIST") throw error;
        if ((await fileDigest(target)) !== sha256)
          throw new Error("custodia_conflicto");
        status = "ya_presente";
      }
      if (process.platform !== "win32") {
        const mounted = await open(destination, "r");
        try {
          await mounted.sync();
        } finally {
          await mounted.close();
        }
      }
      return { name, bytes: Number(info.size), sha256, status };
    } finally {
      await rm(temporary, { force: true });
      await rmdir(work);
    }
  } finally {
    await file.close();
  }
}

if (import.meta.main) {
  process.umask(0o077);
  const [action, ...args] = process.argv.slice(2);
  try {
    let result;
    if (action === "crear" && args.length === 3)
      result = await createBackup(...args);
    else if (action === "restaurar" && args.length === 4)
      result = await restoreBackup(...args);
    else if (action === "custodiar" && args.length === 2)
      result = await custodyBackup(...args);
    else throw new Error("argumentos_invalidos");
    console.log(JSON.stringify(result));
  } catch {
    console.error(
      action === "custodiar"
        ? "No se pudo custodiar la copia. Revisa el CMS, el directorio montado, el espacio disponible y posibles archivos con el mismo nombre."
        : "Operación de respaldo fallida. Verifica destino nuevo, permisos, espacio y material de recuperación.",
    );
    process.exitCode = 1;
  }
}
