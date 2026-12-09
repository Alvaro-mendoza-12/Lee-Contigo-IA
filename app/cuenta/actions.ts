"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  adultAuthConfig,
  callIdentity,
  passwordChangePath,
  requiresPasswordChange,
  sessionFromResponse,
  sessionSeconds,
  validSessionToken,
} from "@/lib/adult-auth";
import { endAdultSession, startAdultSession } from "@/lib/adult-session";
import { workspaceRequest, sameWorkspaceOrigin } from "@/lib/workspace-client";
import { registrationPolicies } from "@/servidor-cuentas/registration-policies.mjs";
import {
  longAccountCode,
  mailboxCode,
} from "@/servidor-cuentas/account-code-format.mjs";

const unavailable =
  "No se pudo conectar con el servicio de cuentas. Vuelve a intentarlo en unos minutos.";
const primaryAddress =
  "Abre LeeContigo desde su dirección principal y vuelve a intentarlo.";
const policiesUpdated =
  "Los documentos del registro se actualizaron. Recarga la página y confirma las dos casillas.";

export async function requestAccountNotice(_previous: string, _data: FormData) {
  const config = adultAuthConfig();
  if (!config) return unavailable;
  if ((await headers()).get("origin") !== config.appOrigin)
    return primaryAddress;
  const response = await workspaceRequest("send-mailbox-proof");
  return response.ok
    ? "Revisa tu correo. Si ya tienes un código vigente, úsalo en este perfil."
    : "No pudimos enviar el código. Vuelve a intentarlo más tarde o contacta con soporte.";
}

type RecoveryRequest = { accepted: boolean; message: string };

export async function requestRecoveryCode(
  _previous: RecoveryRequest,
  data: FormData,
): Promise<RecoveryRequest> {
  const config = adultAuthConfig();
  if (!config) return { accepted: false, message: unavailable };
  if ((await headers()).get("origin") !== config.appOrigin)
    return { accepted: false, message: primaryAddress };
  const email = data.get("email");
  if (
    typeof email !== "string" ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  )
    return { accepted: false, message: "Escribe un correo válido." };
  const response = await callIdentity(config, "enroll", {
    operation: "request-recovery",
    email: email.trim(),
  });
  return response.ok
    ? {
        accepted: true,
        message:
          "Solicitud recibida. Si el correo pertenece a una cuenta con recuperación por correo, recibirás el código. Revisa también el correo no deseado.",
      }
    : {
        accepted: false,
        message:
          "El envío automático no está disponible. Puedes pedir ayuda a soporte.",
      };
}

export async function submitAdultAccount(_previous: string, data: FormData) {
  const config = adultAuthConfig();
  if (!config) return unavailable;
  if ((await headers()).get("origin") !== config.appOrigin)
    return primaryAddress;
  if (!(data instanceof FormData)) return "Revisa los datos del formulario.";
  const mode = data.get("mode");
  if (mode !== "login" && mode !== "register" && mode !== "recover")
    return "Elige una acción de cuenta.";
  const destination = data.get("destino");
  const email = data.get("email");
  const password = data.get("password");
  if (
    typeof email !== "string" ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    typeof password !== "string" ||
    !password.length ||
    [...password].length > 128
  )
    return "Revisa el correo y la contraseña.";
  if ([...password].length < 8)
    return "Usa una contraseña de al menos 8 caracteres.";
  if (mode === "register" && data.get("adult") !== "yes")
    return "Confirma que eres mayor de edad para crear tu cuenta.";
  const [privacyVersion, ...extraPrivacy] = data.getAll("privacyVersion");
  const [termsVersion, ...extraTerms] = data.getAll("termsVersion");
  if (mode === "register") {
    if (privacyVersion === undefined || termsVersion === undefined)
      return "Confirma que leíste el aviso de privacidad y que aceptas las condiciones de la beta.";
    if (
      extraPrivacy.length ||
      extraTerms.length ||
      privacyVersion !== registrationPolicies.privacyVersion ||
      termsVersion !== registrationPolicies.termsVersion
    )
      return policiesUpdated;
  }
  const code =
    mode === "recover"
      ? mailboxCode(data.get("code"))
      : longAccountCode(data.get("code"));
  const direct = mode === "register" && data.get("registration") === "direct";
  const kind = data.get("kind"),
    workspaceName = data.get("workspaceName"),
    institutionType = data.get("institutionType");
  if (
    direct &&
    (!["personal", "family", "school"].includes(String(kind)) ||
      (kind === "personal"
        ? workspaceName !== null || institutionType !== null
        : typeof workspaceName !== "string" ||
          !workspaceName.trim() ||
          workspaceName.trim().length > 80) ||
      (kind === "school" &&
        !["school", "academy", "organization"].includes(
          String(institutionType),
        )))
  )
    return "Revisa el tipo y el nombre de tu espacio.";
  if (mode !== "login" && !direct && !code)
    return mode === "recover"
      ? "Copia el código completo de recuperación que recibiste."
      : "Copia el código completo que te entregó el equipo del piloto.";
  const credentials = { email: email.trim().toLowerCase(), password };
  const registration = {
    ...credentials,
    adult: true,
    privacyVersion,
    termsVersion,
  };
  const payload =
    mode === "register"
      ? direct
        ? {
            ...registration,
            kind,
            ...(kind === "personal" ? {} : { workspaceName }),
            ...(kind === "school" ? { institutionType } : {}),
          }
        : { ...registration, inviteCode: code }
      : mode === "recover"
        ? {
            ...credentials,
            recoveryCode: code,
          }
        : credentials;
  const response = await callIdentity(config, mode, payload);
  if (!response.ok) {
    if (mode === "register" && response.status === 428) return policiesUpdated;
    if (mode === "recover" && response.status === 409) {
      const details = await response.json().catch(() => null);
      if (
        details?.error === "recovery_assistance_required" ||
        details?.error === "recovery_key_required"
      )
        return "El código es válido. Este espacio contiene datos privados y el correo aún no estaba confirmado. Solicita ayuda para recuperar tu cuenta.";
    }
    if (response.status === 429) {
      const retry = Number(response.headers.get("Retry-After"));
      return retry > 0 && retry <= 30
        ? "Hay muchas personas entrando. Espera unos segundos y vuelve a intentarlo."
        : "Hubo demasiados intentos. Espera unos minutos antes de continuar.";
    }
    if (direct && [400, 409].includes(response.status))
      return "No pudimos completar el registro con estos datos. Si ya usaste el correo, inicia sesión o solicita ayuda para recuperar tu acceso.";
    if (
      response.status === 400 ||
      response.status === 409 ||
      (response.status === 401 && mode === "login")
    ) {
      return mode === "login"
        ? "Revisa tu correo y tu contraseña e inténtalo otra vez."
        : "No pudimos completar la solicitud. Revisa el correo y el código, o solicita uno nuevo.";
    }
    return unavailable;
  }
  if (mode === "recover") {
    const carryDestination =
      destination === "biblioteca" ||
      destination === "verificar" ||
      destination === "espacio" ||
      destination === "consentimiento-escolar";
    redirect(
      "/cuenta?aviso=recuperada" +
        (carryDestination ? "&destino=" + destination : ""),
    );
  }
  const session = await response.json().catch(() => null);
  if (
    !validSessionToken(session?.sessionToken) ||
    session?.expiresIn !== sessionSeconds ||
    !sessionFromResponse(session)
  )
    return unavailable;
  await startAdultSession(config, session.sessionToken);
  // A temporary password opens only the screen where the person replaces it.
  if (requiresPasswordChange(session)) redirect(passwordChangePath);
  if (destination === "consentimiento-escolar")
    redirect("/cuenta/consentimiento-escolar");
  if (direct && session.verificationStarted === true)
    redirect("/cuenta?destino=verificar&aviso=registro");
  if (mode === "login") {
    if (destination === "biblioteca") redirect("/biblioteca");
    if (destination === "verificar") redirect("/cuenta?destino=verificar");
    if (destination === "espacio") redirect("/panel#unirme-a-espacio");
  }
  redirect("/acceso");
}

export async function confirmMailbox(data: FormData) {
  const code = mailboxCode(data.get("proof"));
  if (!(await sameWorkspaceOrigin()) || !code)
    redirect("/cuenta?aviso=correo-error");
  const response = await workspaceRequest("confirm-mailbox", {
    code,
  });
  if (response.status === 401) redirect("/cuenta?destino=verificar");
  redirect(
    response.ok
      ? "/cuenta?aviso=correo-verificado"
      : response.status === 429
        ? "/cuenta?aviso=correo-limite&destino=verificar"
        : "/cuenta?aviso=correo-error",
  );
}

export async function closeOtherSessions() {
  if (!(await sameWorkspaceOrigin())) redirect("/cuenta?aviso=sesiones-error");
  const result = await workspaceRequest("close-other-sessions");
  if (result.status === 401) redirect("/cuenta");
  redirect(
    result.ok
      ? "/cuenta?aviso=sesiones-cerradas"
      : "/cuenta?aviso=sesiones-error",
  );
}

export async function logoutAdult() {
  const config = adultAuthConfig();
  if (config && (await headers()).get("origin") === config.appOrigin) {
    if (!(await endAdultSession(config)))
      redirect("/cuenta?aviso=cierre-local");
  }
  redirect("/cuenta");
}

export async function completePasswordChange(
  _previous: string,
  data: FormData,
): Promise<string> {
  const config = adultAuthConfig();
  if (!config) return unavailable;
  if ((await headers()).get("origin") !== config.appOrigin)
    return primaryAddress;
  const password = data.get("password");
  const repeated = data.get("passwordRepeat");
  if (
    typeof password !== "string" ||
    typeof repeated !== "string" ||
    [...password].length < 8 ||
    [...password].length > 128
  )
    return "Usa una contraseña nueva de 8 a 128 caracteres.";
  if (password !== repeated) return "Las dos contraseñas no coinciden.";
  if (data.get("adult") !== "yes")
    return "Confirma que eres mayor de edad para continuar.";
  const [privacyVersion, ...extraPrivacy] = data.getAll("privacyVersion");
  const [termsVersion, ...extraTerms] = data.getAll("termsVersion");
  if (privacyVersion === undefined || termsVersion === undefined)
    return "Confirma que leíste el aviso de privacidad y que aceptas las condiciones de la beta.";
  if (
    extraPrivacy.length ||
    extraTerms.length ||
    privacyVersion !== registrationPolicies.privacyVersion ||
    termsVersion !== registrationPolicies.termsVersion
  )
    return policiesUpdated;
  const response = await workspaceRequest("change-temporary-password", {
    password,
    adult: true,
    privacyVersion,
    termsVersion,
  });
  if (response.status === 401) redirect("/cuenta");
  if (!response.ok) {
    const error = (await response.json().catch(() => null))?.error;
    if (error === "password_change_not_required") redirect("/acceso");
    if (response.status === 428) return policiesUpdated;
    if (error === "password_reused")
      return "Elige una contraseña distinta de la temporal que recibiste.";
    if (response.status === 429)
      return "Hubo demasiados intentos. Espera unos minutos antes de continuar.";
    if (response.status === 400)
      return "Revisa la nueva contraseña y las casillas de confirmación.";
    return unavailable;
  }
  redirect("/acceso");
}
