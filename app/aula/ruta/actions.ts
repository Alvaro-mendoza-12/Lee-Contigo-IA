"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  adultServiceRequest,
  sameWorkspaceOrigin,
} from "@/lib/workspace-client";

export async function updatePath(
  _message: string,
  form: FormData,
): Promise<string> {
  if (!(await sameWorkspaceOrigin()))
    return "Vuelve a abrir la ruta desde tu cuenta.";
  const value = (key: string) => String(form.get(key) ?? "");
  const scope = {
    workspaceId: value("workspaceId"),
    profileId: value("profileId"),
  };
  const part = value("part");
  const input =
    part === "follow-up"
      ? {
          ...scope,
          baselineId: value("baselineId"),
          days: Number(value("days")),
          rights: form.get("reviewed") === "on",
        }
      : part === "assign"
        ? {
            ...scope,
            activityKey: value("activityKey"),
            target: value("target"),
            rights: form.get("reviewed") === "on",
          }
        : part === "preferences"
          ? {
              ...scope,
              part,
              focus: value("focus") || null,
              interest: value("interest") || null,
              ageBand: value("ageBand") || null,
            }
          : {
              ...scope,
              part,
              weekId: value("weekId"),
              minutes:
                value("minutes") === "" ? null : Number(value("minutes")),
            };
  const reply = await adultServiceRequest("learning", {
    operation:
      part === "follow-up"
        ? "path-follow-up"
        : part === "assign"
          ? "path-assign"
          : "path-save",
    input,
  });
  const result = await reply.json().catch(() => null);
  if (result?.error === "assignment_quota")
    return "Se alcanzó la cuota semanal. Consulta el uso y el reinicio en Mi espacio.";
  if (result?.error === "already_assigned")
    return "Ese texto ya está asignado. Revisa el historial del lector.";
  if (result?.error === "follow_up_outside_term")
    return "Elige un plazo que esté dentro de la vigencia del plan.";
  if (!reply.ok)
    return reply.status === 401
      ? "Vuelve a entrar con tu cuenta adulta."
      : reply.status === 403 || reply.status === 404
        ? "El perfil o el material ya no está disponible para esta cuenta."
        : reply.status === 409
          ? "Comprueba la semana, los perfiles activos y la capacidad de la biblioteca."
          : reply.status >= 500
            ? "El servicio no está disponible ahora. Inténtalo otra vez."
            : "Revisa los campos y confirma que has leído la actividad.";
  revalidatePath("/aula/ruta");
  if (part !== "assign" && part !== "follow-up")
    return "Datos de práctica actualizados.";
  revalidatePath("/aula");
  revalidatePath("/aprender");
  if (part === "follow-up" && typeof result?.opensAt === "number") {
    const query = new URLSearchParams({
      espacio: scope.workspaceId,
      perfil: scope.profileId,
    });
    redirect(`/aula/ruta?${query}#lecturas-seguimiento`);
  }

  return result.assigned
    ? "Lectura asignada a " +
        result.assigned +
        (result.assigned === 1 ? " lector." : " lectores.")
    : "Los lectores ya tenían esta actividad.";
}
