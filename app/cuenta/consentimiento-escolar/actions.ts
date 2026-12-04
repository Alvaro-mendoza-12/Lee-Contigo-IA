"use server";

import { redirect } from "next/navigation";
import { longAccountCode } from "@/servidor-cuentas/account-code-format.mjs";
import { schoolConsentVersion } from "@/servidor-cuentas/parent-consent-policy.mjs";
import {
  adultServiceRequest,
  sameWorkspaceOrigin,
} from "@/lib/workspace-client";

const path = "/cuenta/consentimiento-escolar";
type Result = { message?: string; schoolName?: string; groupName?: string };

export async function schoolConsentAction(
  operation: "preview" | "accept" | "withdraw",
  _previous: Result,
  form: FormData,
): Promise<Result> {
  if (!["preview", "accept", "withdraw"].includes(operation))
    return { message: "La solicitud de autorización no es válida." };
  if (!(await sameWorkspaceOrigin()))
    return { message: "Vuelve a abrir el formulario desde tu cuenta." };
  const code = longAccountCode(form.get("code"));
  if (operation !== "withdraw" && !code)
    return { message: "Copia el código completo de autorización." };
  if (
    operation === "accept" &&
    (form.get("accepted") !== "on" ||
      form.get("version") !== schoolConsentVersion)
  )
    return { message: "Lee el aviso vigente y confirma tu autorización." };
  if (operation === "withdraw" && form.get("confirm") !== "on")
    return { message: "Confirma la retirada para continuar." };

  const response = await adultServiceRequest("learning", {
    operation:
      operation === "preview"
        ? "preview-school-consent"
        : operation === "accept"
          ? "accept-school-consent"
          : "withdraw-school-consent",
    input:
      operation === "preview"
        ? { code }
        : operation === "accept"
          ? {
              code,
              version: schoolConsentVersion,
              accepted: true,
              alias: form.get("alias"),
              level: form.get("level"),
              schoolName: form.get("schoolName"),
              groupName: form.get("groupName"),
            }
          : { profileId: form.get("profileId"), confirm: true },
  });
  if (response.status === 401)
    redirect("/cuenta?destino=consentimiento-escolar");
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    return {
      message:
        result?.error === "invalid_consent_code"
          ? "No pudimos confirmar ese código. Comprueba que sea tu cuenta adulta y que el código siga vigente."
          : result?.error === "capacity_exceeded"
            ? "El colegio llegó al límite de plazas. Consulta con el centro y vuelve a intentarlo."
            : "La solicitud no se pudo completar. Revisa los datos o consulta al canal de privacidad.",
    };
  }
  if (operation === "preview") {
    const { schoolName, groupName } = await response.json();
    return { schoolName, groupName };
  }
  redirect(
    path + (operation === "accept" ? "?estado=aceptado" : "?estado=retirado"),
  );
}
