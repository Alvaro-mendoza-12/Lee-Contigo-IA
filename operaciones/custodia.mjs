import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { open, readdir, readFile, realpath, stat } from "node:fs/promises";
import { isAbsolute, join } from "node:path";
import { archivePattern, custodyInWorkingDirectory } from "./respaldo.mjs";

const maxBackupAgeMs = 24 * 60 * 60 * 1000;

function decodeMountField(value) {
  return value.replace(/\\(040|011|012|134)/g, (_, code) =>
    String.fromCharCode(Number.parseInt(code, 8)),
  );
}

export function mountIdentity(
  directory,
  fdinfo,
  mountinfo,
  sourceDev,
  targetDev,
) {
  const mountId = /^mnt_id:\s*(\d+)$/m.exec(fdinfo)?.[1];
  const entry =
    mountId &&
    mountinfo.split("\n").find((line) => line.startsWith(`${mountId} `));
  const [fields, filesystem] = entry?.split(" - ") ?? [];
  const [, , , root, mountPoint] = fields?.split(" ") ?? [];
  const [type, device] = filesystem?.split(" ") ?? [];
  if (
    !root ||
    !mountPoint ||
    !type ||
    !device ||
    decodeMountField(mountPoint) !== directory ||
    sourceDev === targetDev
  ) {
    throw new Error("montaje_de_custodia_invalido");
  }
  return createHash("sha256")
    .update(
      JSON.stringify([decodeMountField(root), type, decodeMountField(device)]),
    )
    .digest("hex");
}

async function enterMount(directory, source) {
  const sourceInfo = await stat(source, { bigint: true });
  if (!sourceInfo.isDirectory() || process.platform !== "linux") {
    throw new Error("montaje_de_custodia_invalido");
  }
  process.chdir(directory);
  if (process.cwd() !== directory)
    throw new Error("montaje_de_custodia_invalido");
  const target = await open(".", constants.O_RDONLY | constants.O_DIRECTORY);
  try {
    const [targetInfo, fdinfo, mountinfo] = await Promise.all([
      target.stat({ bigint: true }),
      readFile(`/proc/self/fdinfo/${target.fd}`, "utf8"),
      readFile("/proc/self/mountinfo", "utf8"),
    ]);
    return mountIdentity(
      directory,
      fdinfo,
      mountinfo,
      sourceInfo.dev,
      targetInfo.dev,
    );
  } finally {
    await target.close();
  }
}

async function latestBackup(source) {
  const files = await readdir(source, { withFileTypes: true });
  const name = files
    .filter((file) => file.isFile() && archivePattern.test(file.name))
    .map((file) => file.name)
    .sort()
    .at(-1);
  if (!name) throw new Error("respaldo_reciente_no_disponible");
  const file = join(source, name);
  const age = Date.now() - (await stat(file)).mtimeMs;
  if (age < -60_000 || age > maxBackupAgeMs) {
    throw new Error("respaldo_reciente_no_disponible");
  }
  return file;
}

if (import.meta.main) {
  process.umask(0o077);
  const [action, sourceDirectory, input, extra] = process.argv.slice(2);
  try {
    if (!sourceDirectory || !input || extra !== undefined) {
      throw new Error("argumentos_invalidos");
    }
    const source = await realpath(sourceDirectory);
    if (action === "preparar") {
      const directory = await realpath(input);
      const identity = await enterMount(directory, source);
      console.log(JSON.stringify({ version: 1, directory, identity }));
    } else if (action === "ejecutar") {
      const config = JSON.parse(await readFile(input, "utf8"));
      if (
        config?.version !== 1 ||
        typeof config.directory !== "string" ||
        !isAbsolute(config.directory) ||
        typeof config.identity !== "string" ||
        !/^[a-f0-9]{64}$/.test(config.identity)
      ) {
        throw new Error("configuracion_de_custodia_invalida");
      }
      if ((await enterMount(config.directory, source)) !== config.identity) {
        throw new Error("montaje_de_custodia_cambiado");
      }
      const result = await custodyInWorkingDirectory(
        await latestBackup(source),
      );
      console.log(`Custodia externa: ${result.status}.`);
    } else {
      throw new Error("argumentos_invalidos");
    }
  } catch (error) {
    const messages = {
      argumentos_invalidos:
        "Usa preparar COPIAS MONTAJE o ejecutar COPIAS CONFIGURACION.",
      configuracion_de_custodia_invalida:
        "La configuración de custodia no es válida.",
      montaje_de_custodia_invalido:
        "El destino debe ser un punto de montaje distinto del origen.",
      montaje_de_custodia_cambiado: "El montaje difiere del destino aprobado.",
      respaldo_reciente_no_disponible:
        "No hay un respaldo reciente para custodiar.",
    };
    console.error(
      Object.hasOwn(messages, error?.message)
        ? messages[error.message]
        : "Custodia externa fallida. Revisa el montaje, el respaldo y el espacio disponible.",
    );
    process.exitCode = 1;
  }
}
