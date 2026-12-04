import { randomUUID } from "node:crypto";
import { readFile, rm } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

type Notice = {
  to: string;
  purpose: "verify" | "recover";
  code: string;
  delivered: boolean;
};

function fakeOutbox() {
  const database = process.env.LEECONTIGO_E2E_MAIL_DB;
  if (!database) throw new Error("Este caso requiere el buzón ficticio.");
  return database + ".mail";
}

async function notices(outbox: string, email: string): Promise<Notice[]> {
  try {
    const content = await readFile(outbox, "utf8");
    return content
      .trim()
      .split("\n")
      .filter(Boolean)
      .map((line): Notice => JSON.parse(line))
      .filter((notice) => notice.to === email);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

async function registerAdult(page: Page, email: string, password: string) {
  await page.addInitScript(() =>
    localStorage.setItem("tutorial-visto", "true"),
  );
  await page.goto("/cuenta?accion=alta&tipo=personal");
  await page.getByLabel("Correo de la persona adulta").fill(email);
  await page.getByLabel("Nueva contraseña").fill(password);
  await page.getByRole("checkbox", { name: /Soy mayor de edad/ }).check();
  await page.getByRole("button", { name: "Crear mi cuenta" }).click();
  await expect(page).toHaveURL(/\/aula\?espacio=/);
}

async function openMailboxVerification(page: Page) {
  if (await page.getByLabel("Código de verificación de correo").isVisible())
    return;
  await page
    .getByText("Verificar mi correo para recibir o enviar invitaciones", {
      exact: true,
    })
    .click();
}

test("una cuenta adulta confirma su buzón y se recupera con el correo recibido", async ({
  page,
  browser,
  baseURL,
}) => {
  const outbox = fakeOutbox();
  const email = "registro-" + randomUUID() + "@example.invalid";
  const password = "Ensayo ficticio de cuenta";
  const newPassword = "Nueva clave del ensayo";
  const recovery = await browser.newPage({ baseURL });

  try {
    await registerAdult(page, email, password);
    await page.goto("/cuenta");
    await openMailboxVerification(page);
    const sendVerification = page.getByRole("button", {
      name: "Enviar código de verificación",
    });
    await sendVerification.click();
    await expect(
      page.getByText(/Revisa tu correo\. Si ya tienes un código vigente/),
    ).toBeVisible();
    await expect
      .poll(() => notices(outbox, email))
      .toEqual([
        expect.objectContaining({ purpose: "verify", delivered: true }),
      ]);

    await sendVerification.click();
    await expect(sendVerification).toBeEnabled();
    const verification = await notices(outbox, email);
    expect(verification).toHaveLength(1);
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
      .poll(() => notices(outbox, email))
      .toEqual([
        expect.objectContaining({ purpose: "verify", delivered: true }),
        expect.objectContaining({ purpose: "recover", delivered: true }),
      ]);
    const [, reset] = await notices(outbox, email);
    const resetPassword = recovery.getByRole("button", {
      name: "Cambiar mi contraseña",
    });
    await recovery
      .getByLabel("Correo de la persona adulta")
      .fill("otro-" + randomUUID() + "@example.invalid");
    await recovery.getByLabel("Código de recuperación").fill(reset.code);
    await recovery.getByLabel("Nueva contraseña").fill(newPassword);
    await resetPassword.click();
    await expect(
      recovery.getByText(
        /No pudimos completar la solicitud\. Revisa el correo y el código/,
      ),
    ).toBeVisible();
    expect((await page.request.get("/cuenta/datos")).status()).toBe(200);

    await recovery.getByLabel("Correo de la persona adulta").fill(email);
    await recovery.getByLabel("Código de recuperación").fill(reset.code);
    await recovery.getByLabel("Nueva contraseña").fill(newPassword);
    await resetPassword.click();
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

test("la verificación ofrece ayuda al fallar el envío y permite reintentar con otro código", async ({
  page,
}) => {
  const outbox = fakeOutbox();
  const email = "fallo-verificacion-" + randomUUID() + "@example.invalid";

  try {
    await registerAdult(page, email, "Ensayo de una entrega fallida");
    await page.goto("/cuenta");
    await openMailboxVerification(page);
    const sendVerification = page.getByRole("button", {
      name: "Enviar código de verificación",
    });
    await sendVerification.click();
    await expect(page.getByText(/No pudimos enviar el código/)).toBeVisible();
    const support = page.getByRole("link", {
      name: "Solicitar verificación a soporte",
    });
    await expect(support).toBeVisible();
    await expect(support).toHaveAttribute("href", /^mailto:/);
    await expect
      .poll(() => notices(outbox, email))
      .toEqual([
        expect.objectContaining({ purpose: "verify", delivered: false }),
      ]);

    await sendVerification.click();
    await expect(
      page.getByText(/Revisa tu correo\. Si ya tienes un código vigente/),
    ).toBeVisible();
    await expect
      .poll(() => notices(outbox, email))
      .toEqual([
        expect.objectContaining({ purpose: "verify", delivered: false }),
        expect.objectContaining({ purpose: "verify", delivered: true }),
      ]);
    const [failed, delivered] = await notices(outbox, email);
    expect(delivered.code).not.toBe(failed.code);

    const code = page.getByLabel("Código de verificación de correo");
    const confirm = page.getByRole("button", { name: "Confirmar mi correo" });
    await code.fill(failed.code);
    await confirm.click();
    await expect(
      page.getByText(/Revisa el código de verificación de correo/),
    ).toBeVisible();
    await openMailboxVerification(page);
    await code.fill(delivered.code);
    await confirm.click();
    await expect(page.getByText("Tu correo ya está verificado.")).toBeVisible();
  } finally {
    await rm(outbox, { force: true });
  }
});
