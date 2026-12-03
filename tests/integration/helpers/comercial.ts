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

export async function openAccount(page: Page, email: string) {
  await page.addInitScript(() =>
    localStorage.setItem("tutorial-visto", "true"),
  );
  const code = operator("admin", "invite", email + "\n");
  await page.goto("/cuenta?accion=alta");
  await page.getByLabel("Correo de la persona adulta").fill(email);
  await page.getByLabel("Código de invitación").fill(code);
  await page.getByLabel("Nueva contraseña").fill("frase de prueba solo local");
  await page.getByRole("checkbox", { name: /Soy mayor de edad/ }).check();
  await page.getByRole("button", { name: "Crear mi cuenta" }).click();
  await page.getByRole("link", { name: "Mi espacio lector" }).click();
}
export async function grantPilot(page: Page, seats: number) {
  await expect(page).toHaveURL(/[?&]espacio=/);
  const workspaceId = new URL(page.url()).searchParams.get("espacio");
  operator(
    "billing",
    "grant-pilot",
    JSON.stringify({
      workspaceId,
      seats,
      days: 28,
      reference: "PILOTO-" + randomUUID(),
      operator: "qa-local",
    }),
  );
  await page.reload();
}
