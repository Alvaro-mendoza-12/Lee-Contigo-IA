"use server";
import { cookies } from "next/headers";
import { redirect, RedirectType } from "next/navigation";
import { revalidatePath } from "next/cache";
import { adultAuthConfig, validSessionToken } from "@/lib/adult-auth";
import { currentAdultToken, endAdultSession } from "@/lib/adult-session";
import { sameWorkspaceOrigin } from "@/lib/workspace-client";
import { learnerRequest, studentCookie } from "./session";
import { compactStudentCode } from "./student-code";

export async function studentAction(
  _previous: string,
  form: FormData,
): Promise<string> {
  const config = adultAuthConfig();
  if (!config || !(await sameWorkspaceOrigin()))
    return "Abre tu actividad desde LeeContigo para continuar.";
  const action = String(form.get("action") ?? "");
  if (action === "enter") {
    const code = compactStudentCode(String(form.get("code") ?? ""));
    if (!/^[0-9a-f]{16}$/i.test(code))
      return "Revisa que tu código tenga cuatro grupos de cuatro letras o números.";
    const response = await learnerRequest("enter", {}, code);
    if (response.status === 401)
      return "Ese código ya no está disponible. Pide uno nuevo a tu acompañante.";
    if (response.status === 403)
      return "Tu espacio de lectura está en pausa. Pide ayuda a tu acompañante.";
    if (response.status === 429)
      return "Espera un momento y vuelve a probar tu código.";
    if (!response.ok)
      return "No pudimos abrir tu lectura. Inténtalo de nuevo con tu acompañante.";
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
  const completingBook = action === "complete-reading";
  if (!completingBook && (action !== "submit" || !form.has("choice")))
    return "Elige una respuesta.";
  const taskId = String(form.get("taskId") ?? "");
  const r = completingBook
    ? await learnerRequest("complete-reading", { taskId })
    : await learnerRequest("submit", {
        taskId,
        choice: Number(form.get("choice")),
        revision: Number(form.get("revision")),
      });
  if (!r.ok)
    return r.status === 401
      ? "Tu turno de lectura terminó. Pide otro código para continuar."
      : completingBook
        ? "No pudimos marcar el libro como terminado. Vuelve a probar."
        : "No pudimos guardar tu intento. Vuelve a probar.";
  revalidatePath("/aprender");
  redirect(
    "/aprender?" +
      new URLSearchParams({ actividad: taskId }) +
      "#titulo-actividad",
    RedirectType.replace,
  );
}

export async function saveStudentAnswer(form: FormData) {
  if (form.get("action") === "submit") await studentAction("", form);
}
