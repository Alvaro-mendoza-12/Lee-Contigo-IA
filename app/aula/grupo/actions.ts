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
  const audience = form.get("audience");
  const selected = audience === "selected";
  const readerIds = form.getAll("readerIds");
  if (
    (kind !== "reading" && kind !== "workshop") ||
    typeof choice !== "string" ||
    (audience !== "group" && !selected) ||
    form.get("reviewed") !== "on"
  )
    return "Revisa el ejercicio y confirma la asignación.";
  if (
    selected &&
    (!readerIds.length || readerIds.some((id) => typeof id !== "string"))
  )
    return kind === "workshop"
      ? "Marca al menos un lector para enviar la práctica."
      : "Marca al menos un lector para enviar la lectura.";
  const reply = await adultServiceRequest("learning", {
    operation:
      kind === "workshop"
        ? selected
          ? "group-workshop-assign-selected"
          : "group-workshop-assign"
        : selected
          ? "group-path-assign-selected"
          : "group-path-assign",
    input: {
      workspaceId: form.get("workspaceId"),
      groupId: form.get("groupId"),
      rights: true,
      ...(kind === "reading"
        ? { activityKey: choice, ...(selected && { readerIds }) }
        : {
            stage: form.get("stage"),
            variant: choice,
            ...(selected && { readerIds }),
          }),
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
  if (result?.error === "group_selection_changed") {
    revalidatePath("/aula/grupo");
    return "La lista de lectores cambió. Revisa la selección y vuelve a intentarlo.";
  }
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
    return selected
      ? "Los lectores seleccionados ya tenían el ejercicio."
      : "Los lectores de esta etapa ya tenían el ejercicio.";
  return result.assigned === 1
    ? "Ejercicio asignado a un lector."
    : `Ejercicio asignado a ${result.assigned} lectores.`;
}
