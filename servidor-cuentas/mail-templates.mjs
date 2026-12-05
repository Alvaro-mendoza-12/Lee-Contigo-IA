import { recoveryLink } from "./account-code-format.mjs";

const htmlCharacters = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

const manualSteps = {
  verificar: "En Perfil y sesiones, introduce este código.",
  recuperar: "En Recuperar mi contraseña, introduce este código con tu correo.",
  alta: "En Cuenta de acompañante, abre «Tengo una invitación» e introduce este código.",
  espacio: "En Mi panel, abre «Unirme con un código» e introduce este código.",
};

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (character) => htmlCharacters[character]);
}

function codeAction(origin, type, code, label, guidance) {
  if (!origin)
    return { label, guidance: `${manualSteps[type]} ${guidance}`, code };
  const link = new URL(
    type === "recuperar" ? recoveryLink(code) : "/cuenta/codigo",
    origin,
  );
  if (type !== "recuperar")
    link.hash = new URLSearchParams({ tipo: type, codigo: code }).toString();
  return { label, guidance, link: link.href, code };
}

function renderAction({ label, guidance, link, code }) {
  const compact = code && /^\d{10}$/.test(code);
  const digits = code
    ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 12px;"><tr><td bgcolor="#edf5ef" style="padding:12px;background-color:#edf5ef;border:1px solid #d1e0d5;border-radius:10px;"><span style="color:#315545;font-size:13px;">${link ? "Código de un solo uso" : escapeHtml(label)}</span><br><code style="font-family:Arial,sans-serif;font-weight:bold;color:#17372d;font-size:${compact ? 26 : 16}px;line-height:1.4;letter-spacing:${compact ? "0.06em" : "normal"};overflow-wrap:anywhere;word-break:break-all;">${escapeHtml(code)}</code></td></tr></table>`
    : "";
  const control = link
    ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 8px;"><tr><td bgcolor="#194735" align="center" style="background-color:#194735;border-radius:10px;"><a href="${escapeHtml(link)}" style="display:block;padding:13px 12px;color:#ffffff;font-family:Arial,sans-serif;font-size:16px;font-weight:bold;line-height:1.3;text-decoration:none;">${escapeHtml(label)}</a></td></tr></table>`
    : "";
  const note = guidance
    ? `<p style="margin:0;color:#47564d;font-size:14px;line-height:1.45;">${escapeHtml(guidance)}</p>`
    : "";
  return `<tr><td style="padding:0 0 16px;">${digits}${control}${note}</td></tr>`;
}

function renderMail({
  subject,
  heading = subject,
  description,
  actions,
  footer,
}) {
  const text = [
    subject,
    description,
    ...actions.map(({ label, guidance, link, code }) =>
      [code ? `Código\n${code}` : null, label, link, guidance]
        .filter(Boolean)
        .join("\n"),
    ),
    footer,
    "LeeContigo",
  ].join("\n\n");

  const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="format-detection" content="telephone=no">
<title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;background-color:#fbf7eb;color:#17372d;font-family:Arial,sans-serif;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#fbf7eb">
<tr><td align="center" style="padding:16px 12px;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="max-width:450px;border:1px solid #dedfce;border-top:3px solid #d2aa45;border-radius:12px;">
<tr><td style="padding:18px;">
<p style="margin:0 0 10px;color:#194735;font-size:15px;font-weight:bold;line-height:1.3;">LeeContigo</p>
<h1 style="margin:0 0 8px;color:#17372d;font-size:24px;line-height:1.25;">${escapeHtml(heading)}</h1>
<p style="margin:0 0 14px;font-size:16px;line-height:1.45;">${escapeHtml(description)}</p>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">${actions.map(renderAction).join("")}</table>
<p style="margin:0;padding-top:16px;border-top:1px solid #dedfce;color:#47564d;font-size:14px;line-height:1.55;">${escapeHtml(footer)}</p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

  return { subject, text, html };
}

const notices = {
  verify: {
    subject: "Verifica tu correo en LeeContigo",
    description:
      "Confirma el correo desde tu cuenta adulta. Así podrás recuperar el acceso si olvidas tu contraseña.",
    type: "verificar",
    action: "Confirmar mi correo",
  },
  recover: {
    subject: "Cambia tu contraseña de LeeContigo",
    heading: "Cambia tu contraseña",
    description: "Abre el formulario con tu código ya escrito.",
    type: "recuperar",
    action: "Cambiar mi contraseña",
  },
};

export function noticeMail(origin, purpose, code) {
  const notice = notices[purpose];
  return renderMail({
    subject: notice.subject,
    heading: notice.heading,
    description:
      purpose === "recover" && !origin
        ? "Escribe este código en el formulario de recuperación de LeeContigo."
        : notice.description,
    actions: [
      codeAction(
        origin,
        notice.type,
        code,
        notice.action,
        purpose === "recover"
          ? "Vence en 15 minutos. Para copiarlo en el celular, mantén pulsado el código."
          : "Vence en 15 minutos y se usa una sola vez.",
      ),
    ],
    footer: "Si no pediste este código, puedes ignorar el mensaje.",
  });
}

export function invitationMail(origin, enrollment, memberCode) {
  const actions = [];
  if (enrollment)
    actions.push(
      codeAction(
        origin,
        "alta",
        enrollment,
        "Crear mi cuenta",
        "El alta vence en 72 horas.",
      ),
    );
  if (memberCode)
    actions.push(
      codeAction(
        origin,
        "espacio",
        memberCode,
        "Aceptar la invitación",
        "La invitación vence en un máximo de 72 horas, según la vigencia del espacio.",
      ),
    );
  if (!actions.length && origin)
    actions.push({
      label: "Abrir mi cuenta",
      link: new URL("/cuenta", origin).href,
    });
  return renderMail({
    subject: "Invitación a LeeContigo",
    description:
      enrollment && memberCode
        ? "Crea tu cuenta adulta con la dirección que recibió este mensaje. Después, acepta la invitación al espacio de lectura."
        : "Usa la dirección que recibió este mensaje para continuar en LeeContigo.",
    actions,
    footer:
      "Si no esperabas esta invitación, puedes ignorarla. Mantén en privado el acceso que contiene.",
  });
}

export function welcomeMail(origin) {
  return renderMail({
    subject: "Te damos la bienvenida a LeeContigo",
    description:
      "Tu correo ya está verificado. Desde tu cuenta adulta puedes preparar lecturas, acompañar a tus lectores y revisar su progreso.",
    actions: [
      { label: "Abrir mi cuenta", link: new URL("/cuenta", origin).href },
    ],
    footer: "Si tienes alguna pregunta, encontrarás ayuda en tu cuenta.",
  });
}
