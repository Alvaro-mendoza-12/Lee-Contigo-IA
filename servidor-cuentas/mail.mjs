import { spawn } from "node:child_process";
import { accessSync, constants, statSync } from "node:fs";
import { isAbsolute } from "node:path";
import { IdentityError } from "./store.mjs";
import { invitationMail, noticeMail, welcomeMail } from "./mail-templates.mjs";

// Header addresses are individual ASCII mailboxes. Never accept display names or address lists.
const mailbox = /^[a-z0-9.!#$%&'*+^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;
/**
 * @typedef {((to: string, enrollment: string | null, memberCode: string | null) => Promise<void>) & {
 *   accountNotice?: (to: string, purpose: "verify" | "recover", code: string) => Promise<void>,
 *   welcome?: (to: string) => Promise<void>,
 *   transport?: "smtp" | "sendmail"
 * }} AccountMailDelivery
 */
function accountOrigin(origin) {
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
      return url.origin;
  } catch {
    // An installation without a public origin can still send invitation codes.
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
  };
}

function createMailTransport(options) {
  return import("nodemailer").then(({ default: nodemailer }) =>
    nodemailer.createTransport({
      ...options,
      disableFileAccess: true,
      disableUrlAccess: true,
    }),
  );
}

export async function verifyAccountSmtp(env = process.env) {
  const options = smtpOptions(env);
  if (
    !options ||
    !mailbox.test(env.LEECONTIGO_MAIL_FROM ?? "") ||
    !accountOrigin(env.LEECONTIGO_APP_ORIGIN)
  )
    throw new Error(
      "Completa los parámetros privados de SMTP, remitente y origen HTTPS.",
    );
  try {
    const client = await createMailTransport(options);
    await client.verify();
  } catch {
    throw new Error(
      "La conexión SMTP autenticada por TLS no se pudo verificar.",
    );
  }
}

function sendmailTransport(command) {
  if (!command || !isAbsolute(command)) return null;
  try {
    if (!statSync(command).isFile()) return null;
    accessSync(command, constants.X_OK);
  } catch {
    return null;
  }
  let formatter;
  return async (message) => {
    formatter ??= createMailTransport({
      streamTransport: true,
      buffer: true,
      newline: "windows",
    });
    const { message: content } = await (await formatter).sendMail(message);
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
  const origin = accountOrigin(env.LEECONTIGO_APP_ORIGIN);
  const transportMode =
    env.LEECONTIGO_SMTP_ENABLED === "1" ? "smtp" : "sendmail";
  let transport;
  if (transportMode === "smtp") {
    const options = smtpOptions(env);
    if (!options || !origin) return null;
    let client;
    transport = async (message) => {
      client ??= createMailTransport(options);
      const { accepted } = await (await client).sendMail(message);
      if (accepted.length !== 1)
        throw new Error("El destinatario no fue aceptado.");
    };
  } else {
    transport = sendmailTransport(env.LEECONTIGO_SENDMAIL_PATH);
  }
  if (!transport) return null;
  async function send(to, message) {
    if (!mailbox.test(to)) throw new IdentityError(400, "invalid_input");
    try {
      await transport({
        ...message,
        from: { name: "LeeContigo", address: from },
        to,
        envelope: { from, to: [to] },
      });
    } catch {
      throw new IdentityError(503, "delivery_unavailable");
    }
  }

  function deliver(to, enrollment, memberCode) {
    return send(to, invitationMail(origin, enrollment, memberCode));
  }

  if (env.LEECONTIGO_SELF_SERVICE_MAIL === "1" && origin) {
    deliver.accountNotice = (to, purpose, code) =>
      send(to, noticeMail(origin, purpose, code));
    deliver.welcome = (to) => send(to, welcomeMail(origin));
  }
  return Object.assign(deliver, { transport: transportMode });
}
