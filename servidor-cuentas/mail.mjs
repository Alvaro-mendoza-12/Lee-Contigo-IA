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
/**
 * @param {Record<string, string | undefined>} [env]
 * @returns {AccountMailDelivery | null}
 */
export function accountMailer(env = process.env) {
  const command = env.LEECONTIGO_SENDMAIL_PATH;
  const from = env.LEECONTIGO_MAIL_FROM;
  if (!command || !isAbsolute(command) || !from || !mailbox.test(from))
    return null;
  try {
    if (!statSync(command).isFile()) return null;
    accessSync(command, constants.X_OK);
  } catch {
    return null;
  }
  const web = env.LEECONTIGO_APP_ORIGIN;
  let link = "";
  if (web) {
    try {
      const u = new URL(web);
      if (
        u.protocol === "https:" &&
        !u.username &&
        !u.password &&
        u.pathname === "/" &&
        !u.search &&
        !u.hash
      )
        link = " " + u.origin + "/cuenta";
    } catch {
      /* Use the known LeeContigo account page. */
    }
  }
  async function send(to, subject, message) {
    if (!mailbox.test(to)) throw new IdentityError(400, "invalid_input");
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
            "Una vez dentro de tu cuenta, abre el panel de espacios y acepta la invitación con este código (válido durante 72 horas):",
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
