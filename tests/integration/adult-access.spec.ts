import { execFileSync } from "node:child_process";
import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { confirmAdultRegistration } from "./helpers/comercial";

const email = "acompanante@example.test";
const password = "una frase privada de prueba";
const newPassword = "otra frase privada de prueba";

function operatorCode(action: "invite" | "recover") {
  const code = execFileSync(
    process.execPath,
    ["servidor-cuentas/admin.mjs", action],
    {
      env: {
        ...process.env,
        LEECONTIGO_IDENTITY_DB: process.env.LEECONTIGO_E2E_DB,
      },
      input: email + "\n",
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    },
  ).trim();
  expect(code).toMatch(/^[A-Za-z0-9_-]{43}$/);
  return code;
}

async function requestStory(page: Page) {
  return (
    await page.request.post("/api/crear", {
      data: {
        idea: "Una ardilla ayuda a encontrar una semilla en el bosque",
        level: "paso",
        adultReviewed: true,
      },
    })
  ).status();
}

test("el alta por invitación, el acceso, la recuperación y el cierre usan el servicio SQLite propio", async ({
  page,
  browser,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("tutorial-visto", "true"),
  );
  await page.goto("/cuenta");
  expect(await requestStory(page)).toBe(401);
  await page.getByText("Tengo una invitación", { exact: true }).click();
  await page
    .getByRole("link", { name: "Crear una cuenta con mi invitación" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Crear mi cuenta de LeeContigo" }),
  ).toBeVisible();
  await page.getByLabel("Correo de la persona adulta").fill(email);
  await page.getByLabel("Código de invitación").fill(operatorCode("invite"));
  await page.getByLabel("Nueva contraseña").fill(password);
  await confirmAdultRegistration(page);
  await page.getByRole("button", { name: "Crear mi cuenta" }).click();
  await expect(page).toHaveURL(/\/panel$/);
  await page.goto("/cuenta");
  await expect(
    page.getByRole("button", { name: "Cerrar sesión" }),
  ).toBeVisible();
  expect(
    (await page.context().cookies()).find(
      (cookie) => cookie.name === "leecontigo-adulto",
    ),
  ).toMatchObject({ httpOnly: true, sameSite: "Lax" });
  expect(await requestStory(page)).toBe(503); // Los proveedores de IA están apagados en esta suite.
  await page.reload();
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(
    page.getByRole("button", { name: "Iniciar sesión" }),
  ).toBeVisible();
  expect(await requestStory(page)).toBe(401);
  await page.getByLabel("Correo de la persona adulta").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page).toHaveURL(/\/panel$/);
  await page.goto("/cuenta");
  await expect(
    page.getByRole("button", { name: "Cerrar sesión" }),
  ).toBeVisible();

  const recovery = await browser.newPage({ baseURL: "http://127.0.0.1:3947" });
  try {
    await recovery.addInitScript(() =>
      localStorage.setItem("tutorial-visto", "true"),
    );
    await recovery.goto("/");
    await recovery.getByRole("link", { name: "Comenzar", exact: true }).click();
    await recovery
      .getByRole("link", { name: "Recuperar mi contraseña" })
      .click();
    await expect(
      recovery.getByRole("heading", { name: "Recuperar el acceso" }),
    ).toBeVisible();
    await expect(
      recovery.getByRole("link", {
        name: "Solicitar ayuda para recuperar mi cuenta",
      }),
    ).toBeVisible();
    await expect(
      recovery.getByRole("button", { name: "Enviar código de recuperación" }),
    ).toHaveCount(0);
    await recovery.getByLabel("Correo de la persona adulta").fill(email);
    await recovery
      .getByLabel("Código de recuperación")
      .fill(operatorCode("recover"));
    await recovery.getByLabel("Nueva contraseña").fill(newPassword);
    await recovery
      .getByRole("button", { name: "Cambiar mi contraseña" })
      .click();
    await expect(
      recovery.getByText(/Ya puedes entrar con tu nueva contraseña/),
    ).toBeVisible();
    await expect(recovery).toHaveURL(
      /\/cuenta\?aviso=recuperada&destino=biblioteca$/,
    );
    expect(await requestStory(page)).toBe(401); // La recuperación revoca el otro navegador.
    await recovery.getByLabel("Correo de la persona adulta").fill(email);
    await recovery.getByLabel("Contraseña", { exact: true }).fill(newPassword);
    await recovery.getByRole("button", { name: "Iniciar sesión" }).click();
    await expect(recovery).toHaveURL(/\/biblioteca$/);
    await recovery.goto("/cuenta");
    await expect(
      recovery.getByRole("button", { name: "Cerrar sesión" }),
    ).toBeVisible();
    expect(await requestStory(recovery)).toBe(503);
    await recovery.getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(
      recovery.getByRole("button", { name: "Iniciar sesión" }),
    ).toBeVisible();
    expect(await requestStory(recovery)).toBe(401);
  } finally {
    await recovery.close();
  }
});
