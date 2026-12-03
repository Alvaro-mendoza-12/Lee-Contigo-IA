"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  adultAuthConfig,
  authenticateAdult,
  type LoginFailure,
} from "@/lib/adult-auth";
import { endAdultSession, startAdultSession } from "@/lib/adult-session";

const messages: Record<LoginFailure, string> = {
  credentials:
    "No se pudo abrir la sesión. Comprueba los datos y usa el correo de tu invitación si participas en el piloto.",
  factor:
    "Tu cuenta requiere un segundo factor. Vuelve a escribir tus datos e incluye tu código de verificación o de respaldo.",
  limit:
    "Se alcanzó el límite de intentos. Espera unos minutos antes de volver a entrar.",
  account:
    "Revisa el estado o la recuperación de tu cuenta en Novvin antes de continuar.",
  unavailable:
    "Ahora no podemos conectar tu cuenta. Puedes volver a intentarlo o seguir en la biblioteca.",
};

export async function loginAdult(_previous: string, data: FormData) {
  const config = adultAuthConfig();
  if (!config || (await headers()).get("origin") !== config.appOrigin)
    return messages.unavailable;
  const email = data.get("email");
  const password = data.get("password");
  const secondFactor = data.get("secondFactor") || "";
  if (data.get("adult") !== "yes")
    return "Para entrar debes confirmar que eres mayor de edad.";
  if (
    typeof email !== "string" ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    typeof password !== "string" ||
    !password.length ||
    password.length > 1024 ||
    typeof secondFactor !== "string" ||
    secondFactor.length > 128
  )
    return "Revisa los datos del formulario.";

  const result = await authenticateAdult(config, {
    email: email.trim().toLowerCase(),
    password,
    secondFactor: secondFactor.trim(),
  });
  if (!result.ok) return messages[result.reason];
  await startAdultSession(result.providerId, config);
  redirect("/cuenta");
}

export async function logoutAdult() {
  const config = adultAuthConfig();
  if (config && (await headers()).get("origin") === config.appOrigin)
    await endAdultSession(config);
  redirect("/cuenta");
}
