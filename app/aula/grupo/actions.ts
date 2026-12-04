"use server";

import { revalidatePath } from "next/cache";
import {
  adultServiceRequest,
  sameWorkspaceOrigin,
} from "@/lib/workspace-client";

export async function assignToGroup(
  _message: string,
  form: FormData,
): Promise<string> {
  if (!(await sameWorkspaceOrigin()))
    return "Vuelve a abrir el resumen desde el aula.";
  const kind = form.get("kind");
  const choice = form.get("choice");
  if (
    (kind !== "reading" && kind !== "workshop") ||
    typeof choice !== "string" ||
    form.get("reviewed") !== "on"
  )
    return "Revisa el ejercicio y confirma la asignación.";
  const reply = await adultServiceRequest("learning", {
    operation:
      kind === "reading" ? "group-path-assign" : "group-workshop-assign",
    input: {
      workspaceId: form.get("workspaceId"),
      groupId: form.get("groupId"),
      rights: true,
      ...(kind === "reading"
        ? { activityKey: choice }
        : { stage: form.get("stage"), variant: choice }),
    },
  });
  const result = await reply.json().catch(() => null);
  if (reply.status === 401)
    return "Tu sesión terminó. Vuelve a entrar con tu cuenta adulta.";
  if (reply.status === 403 || reply.status === 404)
    return "El grupo o el ejercicio ya no está disponible para tu cuenta.";
  if (result?.error === "assignment_quota")
    return "Tu espacio llegó al límite semanal de asignaciones.";
  if (result?.error === "empty_target")
    return "El grupo ya no tiene lectores habilitados en esta etapa.";
  if (!reply.ok || !Number.isSafeInteger(result?.assigned))
    return "No pudimos asignar el ejercicio. Inténtalo de nuevo.";

  for (const path of [
    "/aula/grupo",
    "/aula",
    "/aula/semana",
    "/aula/ruta",
    "/aprender",
  ])
    revalidatePath(path);
  if (result.assigned === 0)
    return "Los lectores de esta etapa ya tenían el ejercicio.";
  return result.assigned === 1
    ? "Ejercicio asignado a un lector."
    : `Ejercicio asignado a ${result.assigned} lectores.`;
}
