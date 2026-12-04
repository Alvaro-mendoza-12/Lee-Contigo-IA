"use server";

import { revalidatePath } from "next/cache";
import {
  adultServiceRequest,
  sameWorkspaceOrigin,
} from "@/lib/workspace-client";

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
