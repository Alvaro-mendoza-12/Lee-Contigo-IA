"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { adultAuthConfig, validSessionToken } from "@/lib/adult-auth";
import { currentAdultToken, endAdultSession } from "@/lib/adult-session";
import { sameWorkspaceOrigin } from "@/lib/workspace-client";
import { learnerRequest, studentCookie } from "./session";

export async function studentAction(
  _previous: string,
  form: FormData,
): Promise<string> {
  const config = adultAuthConfig();
  if (!config || !(await sameWorkspaceOrigin()))
    return "Abre tu actividad desde LeeContigo para continuar.";
  const action = String(form.get("action") ?? "");
  if (action === "enter") {
    const code = String(form.get("code") ?? "");
    if (!/^[0-9a-f]{16}$/i.test(code.replace(/[ -]/g, "")))
      return "Revisa los cuatro grupos de tu código.";
    const response = await learnerRequest("enter", {}, code);
    if (!response.ok)
      return response.status === 401
        ? "Ese código ya no está disponible. Pide uno nuevo a tu acompañante."
        : "No pudimos abrir tu lectura. Inténtalo de nuevo con tu acompañante.";
    const data = await response.json().catch(() => null);
    if (!validSessionToken(data?.studentToken))
      return "No pudimos abrir tu lectura.";
    if (await currentAdultToken(config)) await endAdultSession(config);
    (await cookies()).set({
      ...studentCookie(config),
      value: data.studentToken,
      maxAge: 1800,
    });
    redirect("/aprender");
  }
  if (action === "logout") {
    await learnerRequest("student-logout");
    (await cookies()).set({ ...studentCookie(config), value: "", maxAge: 0 });
    redirect("/aprender");
  }
  if (action !== "submit" || !form.has("choice")) return "Elige una respuesta.";
  const r = await learnerRequest("submit", {
    taskId: String(form.get("taskId") ?? ""),
    choice: Number(form.get("choice")),
    revision: Number(form.get("revision")),
  });
  if (!r.ok)
    return r.status === 401
      ? "Tu turno de lectura terminó. Pide otro código para continuar."
      : "No pudimos guardar tu intento. Vuelve a probar.";
  revalidatePath("/aprender");
  return "";
}
