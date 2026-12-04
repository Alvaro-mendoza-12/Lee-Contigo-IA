import assert from "node:assert/strict";
import { execFile, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:tls";
import { promisify } from "node:util";
import { test } from "node:test";
import { accountMailer } from "../servidor-cuentas/mail.mjs";

const execute = promisify(execFile);
const config = {
  LEECONTIGO_MAIL_FROM: "cuentas@example.invalid",
  LEECONTIGO_APP_ORIGIN: "https://leecontigo.example.invalid",
  LEECONTIGO_SMTP_HOST: "localhost",
  LEECONTIGO_SMTP_USER: "cuentas-sinteticas",
  LEECONTIGO_SMTP_PASSWORD: "credencial-exclusiva-de-prueba",
  LEECONTIGO_SELF_SERVICE_MAIL: "1",
};

test("SMTP puede prepararse sin activar correos y exige configuración completa", () => {
  const active = { ...config, LEECONTIGO_SMTP_ENABLED: "1" };
  assert.equal(accountMailer(config), null);
  assert.equal(
    accountMailer({ ...active, LEECONTIGO_SMTP_PASSWORD: "" }),
    null,
  );
  assert.equal(accountMailer({ ...active, LEECONTIGO_SMTP_TLS: "off" }), null);
  assert.equal(
    accountMailer({ ...active, LEECONTIGO_APP_ORIGIN: "http://localhost" }),
    null,
  );
  assert.equal(
    accountMailer({
      ...active,
      LEECONTIGO_SENDMAIL_PATH: "/usr/sbin/sendmail",
    }),
    null,
  );
  assert.equal(typeof accountMailer(active)?.accountNotice, "function");
});

test(
  "SMTP privado autentica por TLS y solo entrega los avisos al buzón solicitado",
  { timeout: 15000 },
  async (t) => {
    const openssl = process.env.OPENSSL || "openssl";
    if (spawnSync(openssl, ["version"], { windowsHide: true }).status !== 0) {
      t.skip("Se necesita OpenSSL para crear el certificado TLS ficticio.");
      return;
    }
    const directory = await mkdtemp(join(tmpdir(), "lee-smtp-"));
    t.after(() => rm(directory, { recursive: true, force: true }));
    const key = join(directory, "smtp.key");
    const cert = join(directory, "smtp.pem");
    await execute(openssl, [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-days",
      "1",
      "-subj",
      "/CN=localhost",
      "-addext",
      "subjectAltName=DNS:localhost",
      "-keyout",
      key,
      "-out",
      cert,
    ]);

    const messages: string[] = [];
    let logins = 0;
    const server = createServer(
      { key: await readFile(key), cert: await readFile(cert) },
      (socket) => {
        let authenticated = false;
        let message: string[] | null = null;
        let pending = "";
        socket.setEncoding("utf8");
        socket.write("220 localhost\r\n");
        socket.on("data", (chunk: string) => {
          pending += chunk;
          const lines = pending.split("\r\n");
          pending = lines.pop() ?? "";
          for (const line of lines) {
            if (message) {
              if (line === ".") {
                messages.push(message.join("\n"));
                message = null;
                socket.write("250 Aceptado\r\n");
              } else {
                message.push(line);
              }
            } else if (line.startsWith("EHLO ")) {
              socket.write("250-localhost\r\n250 AUTH PLAIN\r\n");
            } else if (line.startsWith("AUTH PLAIN ")) {
              const login = Buffer.from(line.slice(11), "base64").toString();
              authenticated =
                login ===
                "\0" +
                  config.LEECONTIGO_SMTP_USER +
                  "\0" +
                  config.LEECONTIGO_SMTP_PASSWORD;
              if (authenticated) logins++;
              socket.write(
                authenticated ? "235 Sesión válida\r\n" : "535 Rechazado\r\n",
              );
            } else if (line === "QUIT") {
              socket.end("221 Adiós\r\n");
            } else if (!authenticated) {
              socket.write("530 Se requiere autenticación\r\n");
            } else if (
              line === "MAIL FROM:<cuentas@example.invalid>" ||
              line === "RCPT TO:<lector@example.invalid>"
            ) {
              socket.write("250 Aceptado\r\n");
            } else if (line === "DATA") {
              message = [];
              socket.write("354 Envíe el mensaje\r\n");
            } else {
              socket.write("550 Rechazado\r\n");
            }
          }
        });
      },
    );
    t.after(() => server.close());
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const args = {
      env: {
        ...process.env,
        ...config,
        LEECONTIGO_SMTP_ENABLED: "0",
        LEECONTIGO_SMTP_TLS: "tls",
        LEECONTIGO_SMTP_PORT: String((server.address() as AddressInfo).port),
        NODE_EXTRA_CA_CERTS: cert,
      },
      timeout: 9000,
    };
    await execute(
      process.execPath,
      ["servidor-cuentas/comprobar-correo.mjs"],
      args,
    );
    assert.equal(messages.length, 0);
    await execute(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `
    import { accountMailer } from "./servidor-cuentas/mail.mjs";
    import assert from "node:assert/strict";
    process.env.LEECONTIGO_SMTP_ENABLED = "1";
    const send = accountMailer();
    await send.accountNotice("lector@example.invalid", "recover", "codigo-ficticio");
    await assert.rejects(
      send.accountNotice("rechazado@example.invalid", "verify", "codigo-rechazado"),
      { message: "delivery_unavailable" },
    );
  `,
      ],
      args,
    );
    assert.equal(logins, 3);
    assert.equal(messages.length, 1);
    assert.match(messages[0], /Subject: Recupera tu acceso a LeeContigo/);
    assert.match(
      messages[0].replace(/=\n/g, ""),
      /https:\/\/leecontigo\.example\.invalid\/cuenta/,
    );
    assert.match(messages[0], /codigo-ficticio/);
  },
);
