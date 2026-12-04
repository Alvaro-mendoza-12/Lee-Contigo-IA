import { randomUUID } from "node:crypto";
import { readFile, rm } from "node:fs/promises";
import { expect, test } from "@playwright/test";

type Notice = { to: string; purpose: "verify" | "recover"; code: string };

async function notices(outbox: string): Promise<Notice[]> {
  try {
    const content = await readFile(outbox, "utf8");
    return content
      .trim()
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

test("una cuenta adulta confirma su buzón y se recupera con el correo recibido", async ({
  page,
  browser,
  baseURL,
}) => {
  const database = process.env.LEECONTIGO_E2E_MAIL_DB;
  if (!database) throw new Error("Este caso requiere el buzón ficticio.");
  const outbox = database + ".mail";
  const email = "registro-" + randomUUID() + "@example.invalid";
  const password = "Ensayo ficticio de cuenta";
  const newPassword = "Nueva clave del ensayo";
  const recovery = await browser.newPage({ baseURL });

  try {
    await page.addInitScript(() =>
      localStorage.setItem("tutorial-visto", "true"),
    );
    await page.goto("/cuenta?accion=alta&tipo=personal");
    await page.getByLabel("Correo de la persona adulta").fill(email);
    await page.getByLabel("Nueva contraseña").fill(password);
    await page.getByRole("checkbox", { name: /Soy mayor de edad/ }).check();
    await page.getByRole("button", { name: "Crear mi cuenta" }).click();
    await expect(page).toHaveURL(/\/aula\?espacio=/);

    await page.goto("/cuenta");
    await page
      .getByText("Verificar mi correo para recibir o enviar invitaciones", {
        exact: true,
      })
      .click();
    const sendVerification = page.getByRole("button", {
      name: "Enviar código de verificación",
    });
    await sendVerification.click();
    await expect(
      page.getByText(/Revisa tu correo\. Si ya tienes un código vigente/),
    ).toBeVisible();
    await expect
      .poll(async () => (await notices(outbox)).map((notice) => notice.purpose))
      .toEqual(["verify"]);

    await sendVerification.click();
    await expect(sendVerification).toBeEnabled();
    const verification = await notices(outbox);
    expect(verification).toHaveLength(1);
    expect(verification[0].to).toBe(email);
    await page
      .getByLabel("Código de verificación de correo")
      .fill(verification[0].code);
    await page.getByRole("button", { name: "Confirmar mi correo" }).click();
    await expect(page.getByText("Tu correo ya está verificado.")).toBeVisible();
    expect((await page.request.get("/cuenta/datos")).status()).toBe(200);

    await recovery.addInitScript(() =>
      localStorage.setItem("tutorial-visto", "true"),
    );
    await recovery.goto("/cuenta?accion=recuperar");
    await recovery.getByLabel("Correo para recuperar el acceso").fill(email);
    await recovery
      .getByRole("button", { name: "Enviar código de recuperación" })
      .click();
    await expect(
      recovery.getByText(/Si ese correo está verificado en una cuenta/),
    ).toBeVisible();
    await expect
      .poll(async () => (await notices(outbox)).map((notice) => notice.purpose))
      .toEqual(["verify", "recover"]);
    const [, reset] = await notices(outbox);
    expect(reset.to).toBe(email);
    await recovery.getByLabel("Correo de la persona adulta").fill(email);
    await recovery.getByLabel("Código de recuperación").fill(reset.code);
    await recovery.getByLabel("Nueva contraseña").fill(newPassword);
    await recovery
      .getByRole("button", { name: "Cambiar mi contraseña" })
      .click();
    await expect(
      recovery.getByText(/Ya puedes entrar con tu nueva contraseña/),
    ).toBeVisible();
    expect((await page.request.get("/cuenta/datos")).status()).toBe(401);

    await recovery.getByLabel("Correo de la persona adulta").fill(email);
    await recovery.getByLabel("Contraseña", { exact: true }).fill(password);
    const login = recovery.getByRole("button", { name: "Iniciar sesión" });
    await login.click();
    await expect(
      recovery.getByText(/Revisa tu correo y tu contraseña/),
    ).toBeVisible();
    await recovery.getByLabel("Correo de la persona adulta").fill(email);
    await recovery.getByLabel("Contraseña", { exact: true }).fill(newPassword);
    await login.click();
    await expect(recovery).toHaveURL(/\/aula\?espacio=/);
    expect((await recovery.request.get("/cuenta/datos")).status()).toBe(200);
  } finally {
    await recovery.close();
    await rm(outbox, { force: true });
  }
});
