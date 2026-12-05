"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { learnerRequest } from "@/app/aprender/session";
import { sameWorkspaceOrigin } from "@/lib/workspace-client";

export async function finishWorkshop(
  assignmentId: string,
  _previous: string,
): Promise<string> {
  if (!(await sameWorkspaceOrigin()))
    return "Vuelve a abrir tu práctica desde Mis lecturas.";
  const reply = await learnerRequest("workshop-complete", { assignmentId });
  if (reply.status === 401)
    return "Tu turno terminó. Pide otro código para guardar tu avance.";
  if (reply.status === 403 || reply.status === 404)
    return "Esta práctica ya no está disponible. Pide ayuda a tu acompañante.";
  if (!reply.ok) return "No pudimos guardar tu avance. Vuelve a intentarlo.";
  revalidatePath("/aprender");
  redirect(
    `/taller-lectura?${new URLSearchParams({ tarea: assignmentId, resultado: "guardado" })}`,
  );
}
