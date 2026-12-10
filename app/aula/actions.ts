"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  classroomBookMaxCharacters,
  classroomBookMaxPages,
  paginateClassroomBook,
} from "@/servidor-cuentas/classroom-book.mjs";
import { parentConsentVersion } from "@/servidor-cuentas/parent-consent-policy.mjs";
import {
  adultServiceRequest,
  sameWorkspaceOrigin,
} from "@/lib/workspace-client";

const readerUsernamePattern = /^[a-z0-9._-]{3,30}$/;
const usernameRule =
  "El usuario lleva de 3 a 30 caracteres: letras minúsculas sin tilde, números, punto, guion o guion bajo. La contraseña, al menos 6 caracteres.";

export type FormResult = {
  message: string;
  code?: string;
  ok?: boolean;
  savedMaterialId?: string;
};
export async function updateLearning(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  if (!(await sameWorkspaceOrigin()))
    return { message: "Abre el aula desde la web de LeeContigo." };
  const value = (key: string) => String(form.get(key) ?? "");
  let operation = value("operation");
  if (
    ![
      "group",
      "update-group",
      "profile",
      "transfer",
      "level",
      "entry",
      "reader-credentials",
      "archive",
      "restore",
      "delete-profile",
      "rectify-alias",
      "confirm-synthetic",
      "revoke-parent-consent",
      "assign",
      "reuse-material",
      "withdraw-material",
    ].includes(operation)
  )
    return { message: "Vuelve a abrir el aula." };
  const isBook = value("format") === "book";
  const input: Record<string, unknown> = { workspaceId: value("workspaceId") };
  for (const key of [
    "alias",
    "groupId",
    "creationId",
    "level",
    "profileId",
    "responsible",
    "name",
    "course",
    "materialId",
  ])
    if (form.has(key)) input[key] = value(key);
  if (
    ["delete-profile", "withdraw-material", "revoke-parent-consent"].includes(
      operation,
    )
  )
    input.confirm = form.get("confirm") === "on";
  if (operation === "revoke-parent-consent" && input.confirm !== true)
    return { message: "Confirma la retirada antes de continuar." };
  const realRegistration = operation === "profile" && form.has("consentCode");
  if (realRegistration) {
    const consentCode = value("consentCode").trim();
    if (value("consentVersion") !== parentConsentVersion)
      return {
        message:
          "Vuelve a abrir el formulario para leer la versión vigente del aviso.",
      };
    if (
      form.get("parentConsent") !== "on" ||
      !/^[A-Za-z0-9_-]{43}$/.test(consentCode)
    )
      return {
        message:
          "Confirma la autorización y comprueba el código parental de 43 caracteres.",
      };
    Object.assign(input, {
      consentCode,
      consentVersion: parentConsentVersion,
      parentConsent: true,
    });
  } else if (operation === "profile" || operation === "confirm-synthetic") {
    input.synthetic = form.get("synthetic") === "on";
  }
  if (operation === "profile" || operation === "reader-credentials") {
    // Reader sign-in: a pseudonymous username and a password chosen by the adult.
    const username = value("username").trim().toLowerCase();
    const password = value("password");
    if (operation === "reader-credentials" || username || password) {
      if (operation === "profile" && (!username || !password))
        return {
          message:
            "Escribe el usuario y la contraseña del lector, o deja los dos campos vacíos.",
        };
      if (username && !readerUsernamePattern.test(username))
        return { message: usernameRule };
      if ([...password].length < 6 || [...password].length > 128)
        return { message: "Usa una contraseña de 6 a 128 caracteres." };
      if (username) input.username = username;
      input.password = password;
    }
  }
  if (operation === "assign" && value("target") === "library")
    operation = "save-material";
  if (operation === "assign" || operation === "reuse-material") {
    const [kind, id] = value("target").split(":");
    if (!id || !["profile", "group"].includes(kind))
      return { message: "Elige un lector o un grupo." };
    input[kind === "profile" ? "profileId" : "groupId"] = id;
  }
  if (operation === "reuse-material")
    input.rights = form.get("rights") === "on";
  if (operation === "assign" || operation === "save-material") {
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
    if (!passage.trim() || passage.trim().length > classroomBookMaxCharacters)
      return { message: "Usa un texto de hasta 12 000 caracteres." };
    if (isBook && paginateClassroomBook(passage).length > classroomBookMaxPages)
      return { message: "Acorta el cuento hasta que quepa en 15 páginas." };
    Object.assign(input, {
      title: value("title"),
      passage,
      rights: form.get("rights") === "on",
      ...(isBook
        ? { format: "book" }
        : {
            question: value("question"),
            choices: [value("a"), value("b"), value("c")],
            correct: Number(value("correct")),
            hint: value("hint"),
          }),
    });
  }
  const response = await adultServiceRequest("learning", { operation, input });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    if (result?.error === "username_taken")
      return {
        message:
          "Ese usuario ya existe. Elige otro, por ejemplo con el curso o un número.",
      };
    if (result?.error === "username_required")
      return { message: "Escribe un usuario para este lector." };
    if (operation === "reader-credentials" && result?.error === "archived")
      return { message: "Reactiva el lector antes de cambiar su acceso." };
    if (operation === "reader-credentials" && response.status === 400)
      return { message: usernameRule };
    if (result?.error === "parent_consent_required")
      return {
        message:
          "Lee el aviso vigente y confirma el consentimiento con un código de autorización.",
      };
    if (result?.error === "parent_consent_unavailable")
      return {
        message:
          "El alta con autorización parental está en pausa para este espacio.",
      };
    if (result?.error === "invalid_consent_code")
      return {
        message:
          "El código de autorización no está disponible. Comprueba el código con el equipo de privacidad.",
      };
    if (result?.error === "processing_blocked")
      return {
        message:
          "El acceso de este lector está en pausa. Revisa el consentimiento desde su ficha.",
      };
    if (result?.error === "synthetic_required")
      return {
        message:
          "La beta admite únicamente perfiles ficticios. El titular puede revisar un perfil anterior desde su ficha.",
      };
    if (response.status === 401)
      return {
        message: "Tu sesión terminó. Vuelve a entrar con tu cuenta de adulto.",
      };
    if (response.status === 403)
      return {
        message: "Revisa los permisos de tu cuenta y la vigencia del piloto.",
      };
    if (result?.error === "assignment_quota")
      return {
        message:
          "Se alcanzó la cuota semanal de asignaciones. Consulta el uso y el próximo reinicio en Mi espacio. Las lecturas actuales siguen disponibles.",
      };
    if (result?.error === "material_quota")
      return {
        message:
          "El espacio alcanzó la capacidad de materiales propios. Puedes reutilizar material guardado o consultar los planes en Mi espacio.",
      };
    if (result?.error === "book_too_long")
      return { message: "Acorta el cuento hasta que quepa en 15 páginas." };
    if (result?.error === "group_limit")
      return { message: "El plan alcanzó su cupo de grupos. Puedes seguir trabajando con los existentes o cotizar un plan en Mi espacio." };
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
      message: isBook
        ? "Revisa el título, el texto y el permiso para compartir el libro."
        : "Revisa los datos, las tres opciones distintas y el permiso para usar el material.",
    };
  }
  revalidatePath("/aula");
  if (
    [
      "group",
      "update-group",
      "profile",
      "transfer",
      "archive",
      "restore",
      "delete-profile",
      "confirm-synthetic",
      "revoke-parent-consent",
      "assign",
      "reuse-material",
      "withdraw-material",
    ].includes(operation)
  )
    revalidatePath("/panel");
  if (
    operation === "profile" &&
    value("showReaderCard") === "yes" &&
    typeof result?.id === "string"
  ) {
    const next = new URLSearchParams({ espacio: value("workspaceId") });
    if (realRegistration) {
      next.set("perfil", result.id);
      redirect("/aula?" + next + "#consentimiento-registrado");
    }
    const material = value("returnMaterial");
    if (material && material.length <= 64) next.set("material", material);
    const section = next.has("material")
      ? "material-elegido"
      : "lector-" + encodeURIComponent(result.id);
    redirect("/aula?" + next + "#" + section);
  }
  if (
    [
      "withdraw-material",
      "reuse-material",
      "assign",
      "revoke-parent-consent",
    ].includes(operation)
  )
    revalidatePath("/aprender");
  if (operation === "revoke-parent-consent") {
    revalidatePath("/aula/ruta");
    revalidatePath("/aula/semana");
    revalidatePath("/acompanar");
    return {
      ok: true,
      message: "Consentimiento retirado. El acceso del lector está cerrado.",
    };
  }
  if (operation === "reader-credentials")
    return {
      ok: true,
      message:
        "Acceso guardado. Usuario: " +
        result.username +
        ". Entrega la contraseña solo a este lector.",
    };
  if (operation === "profile" && typeof result?.username === "string")
    return {
      ok: true,
      message: "Lector guardado. Usuario: " + result.username + ".",
    };
  if (operation === "entry")
    return {
      ok: true,
      message: "Código de acceso por 15 minutos. Entrégalo solo a este lector.",
      code: result.code,
    };
  if (operation === "save-material")
    return {
      ok: true,
      message: isBook
        ? "Libro guardado en la biblioteca."
        : "Material guardado en la biblioteca.",
      savedMaterialId:
        typeof result?.materialId === "string" ? result.materialId : undefined,
    };
  return {
    ok: true,
    message:
      operation === "withdraw-material"
        ? "Material retirado de las lecturas de estudiantes."
        : operation === "assign" || operation === "reuse-material"
          ? result.assigned
            ? isBook
              ? "Libro asignado. Ya aparece en las lecturas de los destinatarios."
              : "Lectura asignada."
            : "Los lectores elegidos ya tenían esta actividad."
          : "Cambio guardado.",
  };
}
