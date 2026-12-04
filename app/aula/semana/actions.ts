"use server";

import { revalidatePath } from "next/cache";
import {
  adultServiceRequest,
  sameWorkspaceOrigin,
} from "@/lib/workspace-client";

export async function assignWorkshopPractice(
  _previous: string,
  form: FormData,
): Promise<string> {
  if (!(await sameWorkspaceOrigin()))
    return "Vuelve a abrir el plan desde tu cuenta.";
  const variant = form.get("variant");
  const target = form.get("target");
  if (
    (variant !== "primera" && variant !== "nuevo") ||
    (target !== "profile" && target !== "group")
  )
    return "Elige un texto y a quién quieres asignarlo.";
  const response = await adultServiceRequest("learning", {
    operation: "workshop-assign",
    input: {
      workspaceId: form.get("workspaceId"),
      profileId: form.get("profileId"),
      variant,
      target,
      stage: form.get("stage"),
      ...(target === "group" && { groupId: form.get("groupId") }),
    },
  });
  if (response.status === 401)
    return "Tu sesión terminó. Vuelve a entrar con tu cuenta adulta.";
  if (response.status === 403 || response.status === 404)
    return "Este lector o grupo no admite cambios con tu acceso actual.";
  if (response.status === 409) {
    const result = await response.json().catch(() => null);
    return result?.error === "assignment_quota"
      ? "Tu espacio alcanzó el límite semanal de asignaciones."
      : "Cambió la etapa o el grupo del lector. Recarga el plan para volver a elegir.";
  }
  if (!response.ok)
    return "No pudimos asignar la práctica. Inténtalo de nuevo.";
  const { assigned } = await response.json();
  revalidatePath("/aula/semana");
  revalidatePath("/aprender");
  if (assigned === 0) return "La práctica ya estaba asignada.";
  return assigned === 1
    ? "Práctica asignada a un lector."
    : `Práctica asignada a ${assigned} lectores.`;
}

export async function saveWeek(
  _previous: string,
  form: FormData,
): Promise<string> {
  if (!(await sameWorkspaceOrigin()))
    return "Vuelve a abrir el plan desde tu cuenta.";
  const part = form.get("part");
  const scope = {
    workspaceId: form.get("workspaceId"),
    profileId: form.get("profileId"),
    weekId: form.get("weekId"),
    part,
  };
  let input;
  if (part === "target" && form.has("target")) {
    const value = form.get("target");
    input = { ...scope, target: value === "" ? null : Number(value) };
  } else if (part === "observation" && form.has("support")) {
    input = {
      ...scope,
      skill: form.get("skill"),
      support: form.get("support") || null,
    };
  } else return "Revisa los campos de esta semana.";
  const response = await adultServiceRequest("learning", {
    operation: "weekly-save",
    input,
  });
  if (response.status === 409)
    return "Ha comenzado otra semana. Actualiza el plan antes de guardar.";
  if (response.status === 401)
    return "Tu sesión terminó. Vuelve a entrar con tu cuenta adulta.";
  if (response.status === 403 || response.status === 404)
    return "Este perfil no admite cambios con tu acceso actual.";
  if (!response.ok)
    return "No pudimos guardar el cambio. Comprueba los datos y vuelve a intentarlo.";
  revalidatePath("/aula/semana");
  if (part === "observation") {
    revalidatePath("/aula/ruta");
    revalidatePath("/acompanar");
  }
  return part === "target" ? "Meta actualizada." : "Observación actualizada.";
}
