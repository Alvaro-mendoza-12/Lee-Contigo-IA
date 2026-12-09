import { expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";

export function operator(script: string, command: string, input: string) {
  return execFileSync(
    process.execPath,
    ["servidor-cuentas/" + script + ".mjs", command],
    {
      input,
      encoding: "utf8",
      env: {
        ...process.env,
        LEECONTIGO_IDENTITY_DB: process.env.LEECONTIGO_E2E_DB,
      },
      stdio: ["pipe", "pipe", "pipe"],
    },
  ).trim();
}

export async function confirmAdultRegistration(page: Page) {
  await page.getByRole("checkbox", { name: /Soy mayor de edad/ }).check();
  await page.getByRole("checkbox", { name: /He leído el aviso de privacidad/ }).check();
  await page.getByRole("checkbox", { name: /Acepto las condiciones de la beta/ }).check();
}

export async function openAccount(page: Page, email: string) {
  await page.addInitScript(() =>
    localStorage.setItem("tutorial-visto", "true"),
  );
  const code = operator("admin", "invite", email + "\n");
  await page.goto("/cuenta?accion=invitacion");
  await page.getByLabel("Correo de la persona adulta").fill(email);
  await page.getByLabel("Código de invitación").fill(code);
  await page.getByLabel("Nueva contraseña").fill("frase de prueba solo local");
  await confirmAdultRegistration(page);
  await page.getByRole("button", { name: "Crear mi cuenta" }).click();
  await expect(page).toHaveURL(/\/panel$/);
}
export async function grantPilot(page: Page, seats: number) {
  await expect(page).toHaveURL(/[?&]espacio=/);
  const workspaceId = new URL(page.url()).searchParams.get("espacio");
  const reference = "PILOTO-" + randomUUID();
  operator(
    "billing",
    "grant-pilot",
    JSON.stringify({
      workspaceId,
      seats,
      days: 28,
      reference,
      operator: "qa-local",
    }),
  );
  await page.reload();
  return { workspaceId, reference };
}

/** The owner creates a teacher or guardian from «Equipo» with a temporary password. */
export async function createMemberFromPanel(
  page: Page,
  email: string,
  temporaryPassword: string,
) {
  const url = new URL(page.url());
  url.pathname = "/panel";
  url.searchParams.set("seccion", "equipo");
  url.hash = "";
  await page.goto(url.toString());
  await page.getByLabel("Correo de la persona adulta").fill(email);
  await page.getByLabel("Contraseña temporal").fill(temporaryPassword);
  await page.getByRole("button", { name: /^Crear (docente|acompañante)$/ }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Cuenta creada" }),
  ).toBeVisible();
}

/** First sign-in of a created account: it must choose its own password. */
export async function firstSignIn(
  page: Page,
  email: string,
  temporaryPassword: string,
  password = "frase de prueba solo local",
) {
  await page.addInitScript(() => localStorage.setItem("tutorial-visto", "true"));
  await page.goto("/cuenta");
  await page.getByLabel("Correo de la persona adulta").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(temporaryPassword);
  await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
  await expect(page).toHaveURL(/\/cuenta\/nueva-clave$/);
  await page.getByLabel("Nueva contraseña", { exact: true }).fill(password);
  await page.getByLabel("Repite la nueva contraseña").fill(password);
  await confirmAdultRegistration(page);
  await page.getByRole("button", { name: "Guardar contraseña y continuar" }).click();
}
