import "server-only";
import { createHash } from "node:crypto";
import { cache } from "react";
import { redirect } from "next/navigation";
import { readAdultAccess } from "./adult-session";
import { learnerRequest } from "@/app/aprender/session";

type Reader =
  | { kind: "adult"; subject: string; scope: string }
  | { kind: "student"; scope: string };

export const readingAccess = cache(async (): Promise<Reader | null> => {
  const adult = await readAdultAccess();
  if (adult.status === "active")
    return {
      kind: "adult",
      subject: adult.session.subject,
      scope: createHash("sha256")
        .update("leecontigo/adult-library/" + adult.session.subject)
        .digest("hex"),
    };
  const child = await learnerRequest("student-session");
  if (!child.ok) return null;
  const data = await child.json().catch(() => null);
  return typeof data?.scope === "string" && /^[a-f0-9]{64}$/.test(data.scope)
    ? { kind: "student", scope: data.scope }
    : null;
});

export async function requireReadingAccess(entry?: "biblioteca") {
  const identity = await readingAccess();
  if (!identity)
    redirect(
      entry === "biblioteca"
        ? "/cuenta?aviso=lectura&destino=biblioteca"
        : "/cuenta?aviso=lectura",
    );
  return identity;
}
export async function requireAdultReadingAccess() {
  const identity = await requireReadingAccess();
  if (identity.kind !== "adult") redirect("/aprender");
  return identity;
}
