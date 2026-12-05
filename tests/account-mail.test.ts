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
import { invitationMail } from "../servidor-cuentas/mail-templates.mjs";

const execute = promisify(execFile);
const config = {
  LEECONTIGO_MAIL_FROM: "cuentas@example.invalid",
  LEECONTIGO_APP_ORIGIN: "https://leecontigo.example.invalid",
  LEECONTIGO_SMTP_HOST: "localhost",
  LEECONTIGO_SMTP_USER: "cuentas-sinteticas",
  LEECONTIGO_SMTP_PASSWORD: "credencial-exclusiva-de-prueba",
  LEECONTIGO_SELF_SERVICE_MAIL: "1",
};

const recoveryCode = "7214567890";
const verificationCode = "0176543210";
const enrollmentCode = "A".repeat(43);
const schoolCode = "B".repeat(43);

function readAlternative(message: string) {
  const boundary = message.match(
    /^Content-Type: multipart\/alternative;\s+boundary="([^"]+)"/im,
  )?.[1];
  assert.ok(boundary, "Cada mensaje debe contener variantes de texto y HTML.");
  const parts = new Map<string, string>();
  for (const part of message.split(`--${boundary}`).slice(1, -1)) {
    const endOfHeaders = part.indexOf("\n\n");
    const headers = part.slice(0, endOfHeaders);
    const body = part.slice(endOfHeaders + 2).trim();
    const contentType = headers.match(
      /^Content-Type: (text\/(?:plain|html));/im,
    )?.[1];
    assert.ok(contentType);
    if (/^Content-Transfer-Encoding: base64$/im.test(headers)) {
      parts.set(contentType, Buffer.from(body, "base64").toString("utf8"));
    } else if (
      /^Content-Transfer-Encoding: quoted-printable$/im.test(headers)
    ) {
      const decoded = body
        .replace(/=\n/g, "")
        .replace(/=([A-F0-9]{2})/gi, (_, octet) =>
          String.fromCharCode(Number.parseInt(octet, 16)),
        );
      parts.set(contentType, Buffer.from(decoded, "latin1").toString("utf8"));
    } else {
      parts.set(contentType, body);
    }
  }
  const text = parts.get("text/plain");
  const html = parts.get("text/html");
  assert.ok(text && html);
  return { text, html };
}

function assertLinks(
  message: ReturnType<typeof readAlternative>,
  expected: readonly string[],
) {
  const textLinks = [...message.text.matchAll(/^https:\/\/\S+$/gm)].map(
    ([href]) => href,
  );
  const htmlLinks = [...message.html.matchAll(/href="([^"]+)"/g)].map(
    ([, href]) => href.replaceAll("&amp;", "&"),
  );
  assert.deepEqual(textLinks, expected);
  assert.deepEqual(htmlLinks, expected);
  for (const href of htmlLinks) {
    const link = new URL(href);
    assert.equal(link.origin, config.LEECONTIGO_APP_ORIGIN);
    assert.equal(
      link.search,
      link.hash.startsWith("#codigo=") ? "?accion=recuperar" : "",
    );
    assert.equal(link.username, "");
    assert.equal(link.password, "");
  }
  assert.match(message.html, /<html lang="es">/);
  assert.match(message.html, /<h1[\s>]/);
  assert.doesNotMatch(message.html, /<(?:script|form|img|iframe)\b/i);
  assert.doesNotMatch(message.html, /lector@example\.invalid/);
}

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
  assert.equal(typeof accountMailer(active)?.welcome, "function");
  assert.equal(accountMailer(active)?.transport, "smtp");
  assert.equal(
    accountMailer({ ...active, LEECONTIGO_SELF_SERVICE_MAIL: "0" })?.welcome,
    undefined,
  );
});

test("la invitación sin origen HTTPS conserva ambos códigos y los escapa en el HTML", () => {
  const message = invitationMail("", enrollmentCode, '<otro&"código">');
  assert.match(message.text, new RegExp(enrollmentCode));
  assert.match(message.text, /<otro&"código">/);
  assert.match(message.html, /&lt;otro&amp;&quot;código&quot;&gt;/);
  assert.doesNotMatch(message.html, /href=|<otro/);
  assert.match(message.text, /Unirme con un código/);
});

test(
  "SMTP privado autentica por TLS y entrega texto y HTML para los correos de cuenta",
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
                message.push(line.startsWith("..") ? line.slice(1) : line);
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
    const inbox = "lector@example.invalid";
    await send.accountNotice(inbox, "recover", ${JSON.stringify(recoveryCode)});
    await send.accountNotice(inbox, "verify", ${JSON.stringify(verificationCode)});
    await send(inbox, ${JSON.stringify(enrollmentCode)}, ${JSON.stringify(schoolCode)});
    await send(inbox, null, ${JSON.stringify(schoolCode)});
    await send.welcome(inbox);
    await assert.rejects(
      send.accountNotice("rechazado@example.invalid", "verify", "6701234567"),
      { message: "delivery_unavailable" },
    );
  `,
      ],
      args,
    );
    assert.equal(logins, 7);
    assert.equal(messages.length, 5);
    for (const raw of messages) {
      assert.match(raw, /^To: lector@example\.invalid$/m);
      assert.match(raw, /^From: LeeContigo <cuentas@example\.invalid>$/m);
    }
    const [recover, verify, invite, existingInvite, welcome] =
      messages.map(readAlternative);
    const inboxOrigin = config.LEECONTIGO_APP_ORIGIN;
    const actionLink = (type: string, code: string) =>
      `${inboxOrigin}/cuenta/codigo#tipo=${type}&codigo=${code}`;

    assert.match(recover.text, /Código de recuperación de LeeContigo/);
    assert.match(recover.text, /Copiar código/);
    assert.match(verify.text, /Verifica tu correo en LeeContigo/);
    assertLinks(recover, [
      `${inboxOrigin}/cuenta?accion=recuperar#codigo=${recoveryCode}`,
    ]);
    assertLinks(verify, [actionLink("verificar", verificationCode)]);
    assertLinks(invite, [
      actionLink("alta", enrollmentCode),
      actionLink("espacio", schoolCode),
    ]);
    assertLinks(existingInvite, [actionLink("espacio", schoolCode)]);
    for (const [message, code] of [
      [recover, recoveryCode],
      [verify, verificationCode],
      [invite, enrollmentCode],
      [invite, schoolCode],
    ] as const) {
      assert.ok(message.text.split("\n").includes(code));
      assert.ok(message.html.includes(`>${code}</code>`));
    }
    assert.match(invite.html, /según la vigencia del espacio/);
    assertLinks(welcome, [`${inboxOrigin}/cuenta`]);
    assert.match(welcome.text, /Tu correo ya está verificado/);
  },
);
