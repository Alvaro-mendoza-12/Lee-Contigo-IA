"use server";
import { revalidatePath } from "next/cache";
import {
  adultServiceRequest,
  sameWorkspaceOrigin,
} from "@/lib/workspace-client";

export type FormResult = { message: string; code?: string; ok?: boolean };
export async function updateLearning(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  if (!(await sameWorkspaceOrigin()))
    return { message: "Abre el aula desde la web de LeeContigo." };
  const value = (key: string) => String(form.get(key) ?? "");
  const operation = value("operation");
  if (
    ![
      "group",
      "profile",
      "transfer",
      "level",
      "entry",
      "archive",
      "restore",
      "delete-profile",
      "assign",
    ].includes(operation)
  )
    return { message: "Vuelve a abrir el aula." };
  const input: Record<string, unknown> = { workspaceId: value("workspaceId") };
  for (const key of [
    "alias",
    "groupId",
    "level",
    "profileId",
    "responsible",
    "name",
    "course",
  ])
    if (form.has(key)) input[key] = value(key);
  if (operation === "delete-profile")
    input.confirm = form.get("confirm") === "on";
  if (operation === "assign") {
    let passage = value("passage");
    const file = form.get("file");
    if (file instanceof File && file.size) {
      if (passage.trim())
        return {
          message:
            "Elige un archivo o pega el texto. Solo se necesita una de las dos opciones.",
        };
      if (
        !file.name.toLowerCase().endsWith(".txt") ||
        file.size > 32 * 1024 ||
        (file.type &&
          !["text/plain", "application/octet-stream"].includes(file.type))
      )
        return { message: "Usa un archivo .txt de hasta 32 KB." };
      try {
        passage = new TextDecoder("utf-8", { fatal: true }).decode(
          await file.arrayBuffer(),
        );
      } catch {
        return {
          message: "Guarda el archivo como texto UTF-8 y vuelve a adjuntarlo.",
        };
      }
    }
    if (!passage.trim() || passage.trim().length > 12000)
      return { message: "Usa un fragmento de hasta 12 000 caracteres." };
    const [kind, id] = value("target").split(":");
    if (!id || !["profile", "group"].includes(kind))
      return { message: "Elige un lector o un grupo." };
    Object.assign(input, {
      [kind === "profile" ? "profileId" : "groupId"]: id,
      title: value("title"),
      passage,
      question: value("question"),
      choices: [value("a"), value("b"), value("c")],
      correct: Number(value("correct")),
      hint: value("hint"),
      rights: form.get("rights") === "on",
    });
  }
  const response = await adultServiceRequest("learning", { operation, input });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401)
      return {
        message: "Tu sesión terminó. Vuelve a entrar con tu cuenta de adulto.",
      };
    if (response.status === 403)
      return {
        message: "Revisa los permisos de tu cuenta y la vigencia del plan.",
      };
    if (response.status === 409)
      return {
        message:
          "Revisa las plazas, los lectores activos y los límites de este espacio.",
      };
    if (response.status >= 500)
      return {
        message: "El aula no está disponible ahora. Inténtalo otra vez.",
      };
    return {
      message:
        "Revisa los datos, las tres opciones distintas y el permiso para usar el material.",
    };
  }
  revalidatePath("/aula");
  if (operation === "entry")
    return {
      ok: true,
      message: "Código de acceso por 15 minutos. Entrégalo solo a este lector.",
      code: result.code,
    };
  return {
    ok: true,
    message: operation === "assign" ? "Lectura asignada." : "Cambio guardado.",
  };
}
