import { spawn } from "node:child_process";
import { accessSync, constants, statSync } from "node:fs";
import { isAbsolute } from "node:path";
import { IdentityError } from "./store.mjs";

// Header addresses are individual ASCII mailboxes. Never accept display names or address lists.
const mailbox = /^[a-z0-9.!#$%&'*+^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;
/**
 * @typedef {((to: string, enrollment: string | null, memberCode: string | null) => Promise<void>) & {
 *   accountNotice?: (to: string, purpose: "verify" | "recover", code: string) => Promise<void>
 * }} AccountMailDelivery
 */
function accountLink(origin) {
  try {
    const url = new URL(origin ?? "");
    if (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      url.pathname === "/" &&
      !url.search &&
      !url.hash
    )
      return " " + url.origin + "/cuenta";
  } catch {
    // Keep manual account notices available when the public origin is unset.
  }
  return "";
}

function smtpOptions(env) {
  const host = env.LEECONTIGO_SMTP_HOST;
  const portText = env.LEECONTIGO_SMTP_PORT ?? "587";
  const port = Number(portText);
  const mode = env.LEECONTIGO_SMTP_TLS || (port === 465 ? "tls" : "starttls");
  const user = env.LEECONTIGO_SMTP_USER;
  const pass = env.LEECONTIGO_SMTP_PASSWORD;
  if (
    !host ||
    !/^[a-z0-9-]+(?:\.[a-z0-9-]+)*$/i.test(host) ||
    !/^\d{1,5}$/.test(portText) ||
    port < 1 ||
    port > 65535 ||
    !["tls", "starttls"].includes(mode) ||
    !user ||
    !pass ||
    env.LEECONTIGO_SENDMAIL_PATH
  )
    return null;
  return {
    host,
    port,
    secure: mode === "tls",
    requireTLS: mode === "starttls",
    auth: { user, pass },
    dnsTimeout: 2500,
    connectionTimeout: 3000,
    greetingTimeout: 2500,
    socketTimeout: 4200,
    disableFileAccess: true,
    disableUrlAccess: true,
  };
}

function smtpClient(options) {
  return import("nodemailer").then(({ default: nodemailer }) =>
    nodemailer.createTransport(options),
  );
}

export async function verifyAccountSmtp(env = process.env) {
  const options = smtpOptions(env);
  if (
    !options ||
    !mailbox.test(env.LEECONTIGO_MAIL_FROM ?? "") ||
    !accountLink(env.LEECONTIGO_APP_ORIGIN)
  )
    throw new Error(
      "Completa los parámetros privados de SMTP, remitente y origen HTTPS.",
    );
  try {
    const client = await smtpClient(options);
    await client.verify();
  } catch {
    throw new Error(
      "La conexión SMTP autenticada por TLS no se pudo verificar.",
    );
  }
}

function sendmailTransport(command, from) {
  if (!command || !isAbsolute(command)) return null;
  try {
    if (!statSync(command).isFile()) return null;
    accessSync(command, constants.X_OK);
  } catch {
    return null;
  }
  return async (to, subject, message) => {
    const content = [
      "From: " + from,
      "To: " + to,
      "Subject: " + subject,
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: 8bit",
      "",
      ...message,
      "",
    ].join("\r\n");
    await new Promise((resolve, reject) => {
      const child = spawn(command, ["-i", "-t"], {
        shell: false,
        stdio: ["pipe", "ignore", "ignore"],
        windowsHide: true,
      });
      const failure = () =>
        reject(new IdentityError(503, "delivery_unavailable"));
      const timer = setTimeout(() => {
        child.kill();
        failure();
      }, 5500);
      child.once("error", () => {
        clearTimeout(timer);
        failure();
      });
      child.once("close", (code) => {
        clearTimeout(timer);
        if (code === 0) resolve();
        else failure();
      });
      child.stdin.on("error", failure);
      child.stdin.end(content);
    });
  };
}

/**
 * @param {Record<string, string | undefined>} [env]
 * @returns {AccountMailDelivery | null}
 */
export function accountMailer(env = process.env) {
  const from = env.LEECONTIGO_MAIL_FROM;
  if (!from || !mailbox.test(from)) return null;
  const link = accountLink(env.LEECONTIGO_APP_ORIGIN);
  let transport;
  if (env.LEECONTIGO_SMTP_ENABLED === "1") {
    const options = smtpOptions(env);
    if (!options || !link) return null;
    let client;
    transport = async (to, subject, message) => {
      client ??= smtpClient(options);
      const { accepted } = await (
        await client
      ).sendMail({
        from,
        to,
        subject,
        text: message.join("\n"),
        envelope: { from, to: [to] },
      });
      if (accepted.length !== 1)
        throw new Error("El destinatario no fue aceptado.");
    };
  } else {
    transport = sendmailTransport(env.LEECONTIGO_SENDMAIL_PATH, from);
  }
  if (!transport) return null;
  async function send(to, subject, message) {
    if (!mailbox.test(to)) throw new IdentityError(400, "invalid_input");
    try {
      await transport(to, subject, message);
    } catch {
      throw new IdentityError(503, "delivery_unavailable");
    }
  }

  function deliver(to, enrollment, memberCode) {
    return send(to, "Invitacion a LeeContigo", [
      "Una persona adulta ha solicitado una invitación para este correo en LeeContigo.",
      "Abre la página Cuenta de acompañante de LeeContigo." + link,
      ...(enrollment
        ? [
            "Para crear tu cuenta, elige «Crear una cuenta con mi invitación» y usa este código (válido durante 72 horas):",
            enrollment,
          ]
        : []),
      ...(memberCode
        ? [
            "Una vez dentro de tu cuenta, abre el panel de espacios y acepta la invitación con este código (válido hasta 72 horas y sujeto a la vigencia del espacio):",
            memberCode,
          ]
        : []),
      "Guarda los códigos en privado. Si no esperabas este mensaje, puedes ignorarlo.",
    ]);
  }

  if (env.LEECONTIGO_SELF_SERVICE_MAIL === "1" && link) {
    deliver.accountNotice = function (to, purpose, code) {
      const verify = purpose === "verify";
      return send(
        to,
        verify
          ? "Verifica tu correo en LeeContigo"
          : "Recupera tu acceso a LeeContigo",
        [
          verify
            ? "En Perfil y sesiones, introduce este código para confirmar tu correo desde tu cuenta."
            : "En Recuperar mi contraseña, introduce este código junto a tu correo y la nueva contraseña.",
          "Abre LeeContigo." + link,
          "El código vence en 15 minutos y se usa una sola vez:",
          code,
          "Si no solicitaste este código, ignora el mensaje. LeeContigo nunca te pedirá que lo compartas.",
        ],
      );
    };
  }
  return deliver;
}
