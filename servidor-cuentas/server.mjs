import { createHash, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { IdentityError, isStudentWorkSave, openAccounts } from "./store.mjs";
import { accountMailer } from "./mail.mjs";

const maxBody = 4096;
const studentSaveBatchSize = 24;
const studentSaveWindowMs = 8;
const hashHeader = (value) => createHash("sha256").update(value).digest();

function send(res, status, data) {
  res.writeHead(status, {
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(data ? JSON.stringify(data) : undefined);
}

async function readBody(req, maxBytes = maxBody) {
  if (
    req.headers["content-type"]?.split(";")[0].trim().toLowerCase() !==
    "application/json"
  )
    throw new IdentityError(415, "invalid_input");
  if (Number(req.headers["content-length"]) > maxBytes)
    throw new IdentityError(413, "invalid_input");
  const chunks = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > maxBytes) throw new IdentityError(413, "invalid_input");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)),
    );
  } catch {
    throw new IdentityError(400, "invalid_input");
  }
}

export function identityServer(accounts, secret) {
  if (typeof secret !== "string" || !/^[a-f0-9]{64}$/i.test(secret))
    throw new Error(
      "Se requiere un secreto de servicio dedicado de 64 caracteres hexadecimales.",
    );
  const expected = hashHeader("Bearer " + secret);
  let pendingStudentWork = [];
  let saveTimer;

  function savePendingWork() {
    clearTimeout(saveTimer);
    saveTimer = undefined;
    const batch = pendingStudentWork;
    pendingStudentWork = [];
    try {
      // Resolve responses after the SQLite transaction has committed the batch.
      const results = accounts.saveStudentWork(batch.map(({ body }) => body));
      for (const [index, { value, error }] of results.entries()) {
        if (error) batch[index].reject(error);
        else batch[index].resolve(value);
      }
    } catch (error) {
      for (const operation of batch) operation.reject(error);
    }
  }

  function saveStudentWork(body) {
    return new Promise((resolve, reject) => {
      pendingStudentWork.push({ body, resolve, reject });
      if (pendingStudentWork.length >= studentSaveBatchSize) savePendingWork();
      else saveTimer ??= setTimeout(savePendingWork, studentSaveWindowMs);
    });
  }

  const server = createServer(
    {
      maxHeaderSize: 8192,
      headersTimeout: 8000,
      requestTimeout: 12_000,
      connectionsCheckingInterval: 3000,
      keepAliveTimeout: 5000,
    },
    async (req, res) => {
      try {
        if (req.method === "GET" && req.url === "/healthz")
          return send(res, 200, { ready: true });
        if (
          !timingSafeEqual(
            expected,
            hashHeader(req.headers.authorization ?? ""),
          )
        )
          throw new IdentityError(401, "unauthorized_service");
        const route =
          /^\/v1\/(register|recover|login|session|logout|enroll|workspace|learning)$/.exec(
            req.url ?? "",
          );
        if (!route) throw new IdentityError(404, "not_found");
        if (req.method !== "POST") {
          res.setHeader("Allow", "POST");
          throw new IdentityError(405, "invalid_input");
        }
        const action = route[1];
        const body = await readBody(req, action === "learning" ? 65536 : maxBody);
        const data = await (isStudentWorkSave(action, body)
          ? saveStudentWork(body)
          : accounts.execute(action, body));
        send(res, data ? 200 : 204, data);
      } catch (error) {
        if (!req.complete) {
          res.setHeader("Connection", "close");
          req.resume();
        }
        if (error instanceof IdentityError) {
          if (error.retryAfter) res.setHeader("Retry-After", error.retryAfter);
          send(res, error.status, { error: error.message });
        } else {
          // Internal errors can contain statements or values. Keep diagnostics free of account data.
          console.error(
            "Fallo interno en el servicio de cuentas de LeeContigo.",
          );
          send(res, 503, { error: "unavailable" });
        }
      }
    },
  );
  // This listener is private. Keep a bounded allowance for overlapping classroom requests.
  server.maxConnections = 192;
  return server;
}

if (import.meta.main) {
  try {
    process.umask(0o077);
    const port = Number(process.env.LEECONTIGO_IDENTITY_PORT ?? 4782);
    if (!Number.isInteger(port) || port < 1 || port > 65535)
      throw new Error("Puerto inválido.");
    const delivery = accountMailer();
    if (
      (process.env.LEECONTIGO_SMTP_ENABLED === "1" && !delivery) ||
      (process.env.LEECONTIGO_SELF_SERVICE_MAIL === "1" && !delivery?.accountNotice)
    ) throw new Error("Configuración de correo incompleta.");
    const accounts = openAccounts(process.env.LEECONTIGO_IDENTITY_DB, Date.now, delivery, {
      sendProofOnSignup: true,
    });
    const server = identityServer(
      accounts,
      process.env.LEECONTIGO_IDENTITY_TOKEN,
    );
    accounts.prune();
    const timer = setInterval(() => {
      try {
        accounts.prune();
      } catch {
        console.error("No se pudo completar la limpieza de cuentas.");
      }
    }, 60_000).unref();
    server.once("close", () => {
      clearInterval(timer);
      accounts.close();
    });
    server.once("error", () => {
      console.error("No se pudo abrir el puerto local de cuentas.");
      process.exitCode = 1;
      server.close();
    });
    process.once("SIGTERM", () => server.close());
    process.once("SIGINT", () => server.close());
    server.listen(port, "127.0.0.1", () =>
      console.info("Servicio de cuentas de LeeContigo listo en loopback."),
    );
  } catch {
    console.error(
      "No se pudo iniciar cuentas. Revisa el entorno, la ruta, los permisos y la versión de la base dedicada.",
    );
    process.exitCode = 1;
  }
}
