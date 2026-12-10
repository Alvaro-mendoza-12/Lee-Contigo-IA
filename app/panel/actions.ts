"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { sameWorkspaceOrigin, workspaceRequest } from "@/lib/workspace-client";
import { adultAuthConfig, callIdentity } from "@/lib/adult-auth";

export type PanelFeedback = { message?: string; email?: string; code?: string };
const errors: Record<string, string> = {
  mailbox_unverified:
    "Primero verifica tu correo desde Perfil y sesiones. Después vuelve a esta invitación.",
  invalid_input: "Revisa los campos y vuelve a intentarlo.",
  starter_already_used:
    "Tu cuenta ya activó la modalidad gratuita de este tipo. Abre ese espacio desde Mi espacio.",
  existing_license:
    "Este espacio ya tiene una licencia registrada. Consulta los planes para gestionar su continuidad.",
  already_member: "Esta persona ya pertenece al espacio.",
  workspace_suspended:
    "El espacio está suspendido. Contacta con el equipo del piloto.",
  forbidden: "Tu cuenta carece de permiso para esta acción.",
  license_inactive: "Necesitas una licencia vigente para continuar.",
  capacity_exceeded: "La solicitud supera las plazas disponibles.",
  teacher_limit:
    "El plan alcanzó su cupo de docentes. La dirección puede revisar el equipo y sus invitaciones o cotizar más capacidad en Planes.",
  not_found: "El registro ya no está disponible.",
  invalid_code:
    "Revisa el código y entra con el correo que recibió la invitación.",
  rate_limited: "Alcanzaste el límite de solicitudes. Inténtalo más tarde.",
  delivery_unavailable:
    "El correo de altas no está disponible. Solicita la invitación por el canal del piloto.",
};

const operations = {
  create: ["name", "kind"],
  "activate-starter": ["workspaceId"],
  accept: ["code"],
  invite: ["workspaceId", "email", "role"],
  "remove-member": ["workspaceId", "subject"],
  "revoke-invite": ["workspaceId", "email"],
} as const;

export async function panelAction(
  operation: keyof typeof operations,
  _previous: PanelFeedback,
  data: FormData,
): Promise<PanelFeedback> {
  if (!(await sameWorkspaceOrigin()) || !Object.hasOwn(operations, operation))
    return { message: "Abre de nuevo la página para continuar." };
  const input: Record<string, string | number> = {};
  for (const field of operations[operation]) {
    const value = data.get(field);
    if (typeof value !== "string" || !value.trim() || value.length > 254)
      return { message: "Completa los campos del formulario." };
    input[field] = value.trim();
  }
  const response = await workspaceRequest(operation, input);
  if (response.status === 401) redirect("/cuenta");
  const result = await response.json().catch(() => ({}));
  if (!response.ok)
    return {
      message:
        errors[result?.error] ||
        "No se pudo completar la operación. Comprueba el estado antes de repetirla.",
    };
  revalidatePath("/panel");
  if (operation === "invite") {
    if (result.delivery === "manual" && typeof result.code === "string")
      return { email: String(input.email), code: result.code };
    return { message: "Invitación enviada al correo de la persona adulta." };
  }
  const workspaceId = result.workspaceId ?? input.workspaceId;
  if (operation === "accept")
    redirect("/acceso?espacio=" + encodeURIComponent(workspaceId));
  // Team changes keep the owner in «Equipo»; other operations open «Inicio».
  const section = ["remove-member", "revoke-invite"].includes(operation)
    ? "&seccion=equipo"
    : "";
  redirect(
    "/panel?espacio=" +
      encodeURIComponent(workspaceId) +
      section +
      "&hecho=" +
      operation,
  );
}

export async function requestEnrollment(
  _previous: PanelFeedback,
  data: FormData,
): Promise<PanelFeedback> {
  const config = adultAuthConfig();
  if (!config || !(await sameWorkspaceOrigin()))
    return {
      message: "El acceso por correo no está disponible en este entorno.",
    };
  const email = data.get("email");
  if (
    typeof email !== "string" ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    data.get("adult") !== "yes"
  )
    return { message: "Confirma que eres adulto y escribe tu correo." };
  const res = await callIdentity(config, "enroll", { email: email.trim() });
  if (res.ok)
    return {
      message:
        "Si corresponde un alta, recibirás las instrucciones en tu correo. Si ya tienes cuenta puedes iniciar sesión.",
    };
  const result = await res.json().catch(() => ({}));
  return {
    message:
      errors[result?.error] ||
      "No pudimos tramitar el alta. Solicita una invitación al equipo que organiza tu piloto.",
  };
}
