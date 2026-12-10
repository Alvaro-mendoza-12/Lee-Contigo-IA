"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sameWorkspaceOrigin, workspaceRequest } from "@/lib/workspace-client";

export type CreateMemberResult = {
  ok?: true;
  /** False when the email already had an account: it joins without a password change. */
  created?: boolean;
  error?: string;
};

const errors: Record<string, string> = {
  invalid_input:
    "Revisa el correo, el rol y la contraseña temporal, que debe tener al menos 10 caracteres.",
  forbidden: "Solo la persona titular del espacio puede añadir cuentas.",
  license_inactive: "Necesitas una licencia vigente para añadir personas.",
  workspace_suspended:
    "El espacio está suspendido. Contacta con el equipo del piloto.",
  already_member: "Esta persona ya pertenece al espacio.",
  teacher_limit:
    "El plan alcanzó su cupo de docentes. Revisa el equipo y sus invitaciones o cotiza más capacidad en Planes.",
  rate_limited:
    "Alcanzaste el límite de altas por ahora. Inténtalo de nuevo más tarde.",
  mailbox_unverified:
    "Primero verifica tu correo desde Perfil y sesiones. Después vuelve a crear la cuenta.",
  account_unavailable:
    "No pudimos completar el alta con ese correo. Vuelve a intentarlo.",
};

export async function createMemberAction(
  _previous: CreateMemberResult,
  formData: FormData,
): Promise<CreateMemberResult> {
  if (!(await sameWorkspaceOrigin()))
    return { error: "Abre de nuevo la página para continuar." };
  const field = (name: string) => {
    const value = formData.get(name);
    return typeof value === "string" ? value : "";
  };
  const workspaceId = field("workspaceId").trim();
  const email = field("email").trim().toLowerCase();
  const role = field("role");
  const temporaryPassword = field("temporaryPassword");
  if (!workspaceId || workspaceId.length > 64)
    return { error: "Abre de nuevo la página para continuar." };
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return { error: "Escribe un correo válido." };
  if (role !== "teacher" && role !== "guardian")
    return { error: "Elige el rol de la persona." };
  const length = [...temporaryPassword].length;
  if (length < 10 || length > 128)
    return {
      error: "Usa una contraseña temporal de 10 a 128 caracteres.",
    };
  const response = await workspaceRequest("create-member", {
    workspaceId,
    email,
    role,
    temporaryPassword,
  });
  if (response.status === 401) redirect("/cuenta");
  const result = await response.json().catch(() => null);
  if (!response.ok)
    return {
      error:
        errors[result?.error] ??
        (response.status === 429
          ? errors.rate_limited
          : "No se pudo conectar con el servicio de cuentas. Vuelve a intentarlo en unos minutos."),
    };
  revalidatePath("/panel");
  revalidatePath("/aula");
  return { ok: true, created: result?.created === true };
}
