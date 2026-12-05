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
  const link = new URL("/cuenta/codigo", origin);
  link.hash = new URLSearchParams({ tipo: type, codigo: code }).toString();
  return { label, guidance, link: link.href, code };
}

function renderAction({ label, guidance, link, code }) {
  const control = link
    ? `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 10px;"><tr><td bgcolor="#194735" style="background-color:#194735;border-radius:10px;"><a href="${escapeHtml(link)}" style="display:inline-block;padding:13px 20px;color:#ffffff;font-family:Arial,sans-serif;font-size:16px;font-weight:bold;line-height:1.3;text-decoration:underline;">${escapeHtml(label)}</a></td></tr></table>`
    : `<p style="margin:0 0 10px;font-size:16px;line-height:1.5;"><strong>${escapeHtml(label)}</strong><br><code style="overflow-wrap:anywhere;word-break:break-word;">${escapeHtml(code)}</code></p>`;
  const manual =
    link && code
      ? `<p style="margin:0 0 10px;font-size:15px;line-height:1.45;">También puedes copiar este código<br><code style="overflow-wrap:anywhere;word-break:break-word;">${escapeHtml(code)}</code></p>`
      : "";
  const note = guidance
    ? `<p style="margin:0;color:#47564d;font-size:15px;line-height:1.55;">${escapeHtml(guidance)}</p>`
    : "";
  return `<tr><td style="padding:0 0 22px;">${control}${manual}${note}</td></tr>`;
}

function renderMail({ subject, description, actions, footer }) {
  const text = [
    subject,
    description,
    ...actions.map(({ label, guidance, link, code }) =>
      [
        label,
        link,
        link && code ? `También puedes copiar este código\n${code}` : code,
        guidance,
      ]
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
<title>${escapeHtml(subject)}</title>
<style>@media screen and (max-width:480px){.mail-padding{padding:22px 16px!important}.mail-content{padding:24px 20px!important}.mail-title{font-size:26px!important}}</style>
</head>
<body style="margin:0;background-color:#fbf7eb;color:#17372d;font-family:Arial,sans-serif;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#fbf7eb">
<tr><td class="mail-padding" align="center" style="padding:36px 24px;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="max-width:560px;border:1px solid #dedfce;border-top:5px solid #d2aa45;border-radius:16px;">
<tr><td class="mail-content" style="padding:32px;">
<p style="margin:0 0 22px;color:#194735;font-size:21px;font-weight:bold;line-height:1.3;">LeeContigo</p>
<h1 class="mail-title" style="margin:0 0 14px;color:#17372d;font-size:30px;line-height:1.25;">${escapeHtml(subject)}</h1>
<p style="margin:0 0 24px;font-size:16px;line-height:1.6;">${escapeHtml(description)}</p>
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
    subject: "Recupera tu acceso a LeeContigo",
    description:
      "Usa este código con el correo de tu cuenta y elige una nueva contraseña. Si la página pide una clave de respaldo, usa la que descargaste desde tu perfil. Al guardar, se cerrarán tus sesiones anteriores.",
    type: "recuperar",
    action: "Cambiar mi contraseña",
  },
};

export function noticeMail(origin, purpose, code) {
  const notice = notices[purpose];
  return renderMail({
    subject: notice.subject,
    description: notice.description,
    actions: [
      codeAction(
        origin,
        notice.type,
        code,
        notice.action,
        "Vence en 15 minutos y se usa una sola vez.",
      ),
    ],
    footer:
      "Si no solicitaste este mensaje, puedes ignorarlo. Mantén en privado el acceso que contiene.",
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
