import { randomUUID } from "node:crypto";
import { readFile, rm } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { noticeMail } from "../../servidor-cuentas/mail-templates.mjs";

type Notice = {
  to: string;
  delivered: boolean;
} & (
  | { purpose: "verify" | "recover"; code: string }
  | {
      purpose: "invite";
      registrationCode: string | null;
      spaceCode: string | null;
    }
);

function fakeOutbox(email: string) {
  const database = process.env.LEECONTIGO_E2E_MAIL_DB;
  if (!database) throw new Error("Este caso requiere el buzón ficticio.");
  const address = /^([a-z0-9-]+)@example\.invalid$/.exec(email);
  if (!address) throw new Error("Este caso requiere un correo ficticio.");
  return database + ".mail-" + address[1];
}

async function deliveries(outbox: string): Promise<Notice[]> {
  try {
    const content = await readFile(outbox, "utf8");
    return content
      .trim()
      .split("\n")
      .filter(Boolean)
      .map((line): Notice => JSON.parse(line));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

async function notices(outbox: string) {
  return (await deliveries(outbox)).filter(
    (notice) => notice.purpose !== "invite",
  );
}

async function submitRegistration(page: Page, email: string, password: string) {
  await page.getByLabel("Correo de la persona adulta").fill(email);
  await page.getByLabel("Nueva contraseña").fill(password);
  await page.getByRole("checkbox", { name: /Soy mayor de edad/ }).check();
  await page
    .getByRole("checkbox", { name: /He leído el aviso de privacidad/ })
    .check();
  await page
    .getByRole("checkbox", { name: /Acepto las condiciones de la beta/ })
    .check();
  await page.getByRole("button", { name: "Crear mi cuenta" }).click();
}

async function registerAdult(
  page: Page,
  email: string,
  password: string,
  school?: string,
) {
  await page.addInitScript(() =>
    localStorage.setItem("tutorial-visto", "true"),
  );
  await page.goto(
    school
      ? "/cuenta?accion=alta&tipo=institucion"
      : "/cuenta?accion=alta&tipo=personal",
  );
  if (school) await page.getByLabel("Nombre de la institución").fill(school);
  await submitRegistration(page, email, password);
  await expect(page).toHaveURL(/\/cuenta\?destino=verificar&aviso=registro$/);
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
  const email = "registro-" + randomUUID() + "@example.invalid";
  const outbox = fakeOutbox(email);
  const password = "Ensayo ficticio de cuenta";
  const newPassword = "Nueva clave del ensayo";
  const recovery = await browser.newPage({ baseURL });
  await recovery.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        async writeText(value: string) {
          sessionStorage.setItem("codigo-ficticio-copiado", value);
        },
      },
    });
  });

  try {
    await registerAdult(page, email, password);
    await expect(page.getByText(/Tu cuenta está creada/)).toBeVisible();
    const sendVerification = page.getByRole("button", {
      name: "Enviar código de verificación",
    });
    await expect
      .poll(() => notices(outbox))
      .toEqual([
        expect.objectContaining({
          to: email,
          purpose: "verify",
          delivered: true,
        }),
      ]);

    await sendVerification.click();
    await expect(
      page.getByText(/Revisa tu correo\. Si ya tienes un código vigente/),
    ).toBeVisible();
    const verification = await notices(outbox);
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
    const recoveryEmail = recovery.getByLabel("Correo de tu cuenta");
    const recoveryCode = recovery.getByLabel("Código de recuperación");
    const newSecret = recovery.getByLabel("Nueva contraseña");
    await expect(recoveryEmail).toHaveCount(1);
    await expect(recoveryCode).toBeVisible();
    await expect(newSecret).toBeVisible();
    await expect(recovery.getByLabel("Clave de respaldo")).toHaveCount(0);
    await recoveryEmail.fill(email);
    await newSecret.fill(newPassword);
    await recovery
      .getByRole("button", { name: "Enviar código de recuperación" })
      .click();
    await expect(recovery.getByText(/Solicitud recibida/)).toBeVisible();
    await expect(recoveryEmail).toHaveValue(email);
    await expect(newSecret).toHaveValue(newPassword);
    await expect
      .poll(() => notices(outbox))
      .toEqual([
        expect.objectContaining({ purpose: "verify", delivered: true }),
        expect.objectContaining({
          to: email,
          purpose: "recover",
          delivered: true,
        }),
      ]);
    const [, reset] = await notices(outbox);
    if (reset.purpose !== "recover")
      throw new Error("Falta el código de recuperación.");
    await recovery.goto("about:blank");
    await recovery.setContent(noticeMail(baseURL!, "recover", reset.code).html);
    await recovery.getByRole("link", { name: "Copiar código" }).click();
    await expect(recoveryCode).toHaveValue(reset.code);
    await expect(recovery).toHaveURL(/\/cuenta\?accion=recuperar$/);
    await recovery.getByRole("button", { name: "Copiar código" }).click();
    await expect(recovery.getByText("Código copiado.")).toBeVisible();
    const copied = await recovery.evaluate(() =>
      sessionStorage.getItem("codigo-ficticio-copiado"),
    );
    expect(copied).toBe(reset.code);
    await page.goto(`/cuenta?accion=recuperar#codigo=${reset.code}`);
    await expect(page.getByLabel("Código de recuperación")).toHaveValue(
      reset.code,
    );
    await expect(page).toHaveURL(/\/cuenta\?accion=recuperar$/);
    const resetPassword = recovery.getByRole("button", {
      name: "Cambiar mi contraseña",
    });
    await recoveryEmail.fill("otro-" + randomUUID() + "@example.invalid");
    await recovery.getByLabel("Código de recuperación").fill(reset.code);
    await recovery.getByLabel("Nueva contraseña").fill(newPassword);
    await resetPassword.click();
    await expect(
      recovery.getByText(
        /No pudimos completar la solicitud\. Revisa el correo y el código/,
      ),
    ).toBeVisible();
    expect((await page.request.get("/cuenta/datos")).status()).toBe(200);

    await recovery.goto("/cuenta?accion=recuperar");
    await recoveryEmail.fill(email);
    await recoveryCode.fill(copied!);
    await newSecret.fill(newPassword);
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

test("el registro personal conserva la selección y los datos del formulario tras un fallo temporal", async ({
  page,
}) => {
  const email = "fallo-registro-" + randomUUID() + "@example.invalid";
  const outbox = fakeOutbox(email);
  await page.addInitScript(() =>
    localStorage.setItem("tutorial-visto", "true"),
  );
  await page.goto("/cuenta?accion=alta");
  const personal = page.getByRole("radio", { name: "Personal" });
  await personal.check();
  await submitRegistration(page, email, "Clave ficticia para reintentar");
  await expect(
    page.getByText(/No se pudo conectar con el servicio de cuentas/),
  ).toBeVisible();
  await expect(page.getByLabel("Nueva contraseña")).toHaveValue("");
  await expect(personal).toBeChecked();
  await expect(page.getByLabel("Correo de la persona adulta")).toHaveValue(
    email,
  );
  await expect(page.getByLabel("Nombre de tu espacio familiar")).toHaveCount(0);
  await expect(
    page.getByRole("checkbox", { name: /Soy mayor de edad/ }),
  ).toBeChecked();
  await expect(
    page.getByRole("checkbox", { name: /He leído el aviso de privacidad/ }),
  ).toBeChecked();
  await expect(
    page.getByRole("checkbox", { name: /Acepto las condiciones de la beta/ }),
  ).toBeChecked();
  await page
    .getByLabel("Nueva contraseña")
    .fill("Clave ficticia para reintentar");
  await page.getByRole("button", { name: "Crear mi cuenta" }).click();
  await expect(page.getByText(/Tu cuenta está creada/)).toBeVisible();
  await expect.poll(() => notices(outbox)).toHaveLength(1);
  await page.getByRole("link", { name: "Mi espacio lector" }).click();
  await expect(
    page.getByRole("heading", { name: "Mi lectura", exact: true }),
  ).toBeVisible();
  await rm(outbox, { force: true });
});

test("un adulto que aún no confirmó el correo recupera su espacio con el código y la clave de respaldo", async ({
  page,
  browser,
  baseURL,
}) => {
  const email = `acceso-pendiente-${randomUUID()}@example.invalid`;
  const outbox = fakeOutbox(email);
  const recovery = await browser.newPage({ baseURL });
  const password = "Clave nueva de la cuenta pendiente";
  try {
    await registerAdult(page, email, "Clave inicial del ensayo");
    await expect.poll(() => notices(outbox)).toHaveLength(1);
    const started = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Descargar una clave de respaldo" })
      .click();
    const file = await (await started).path();
    const key = (await readFile(file!, "utf8")).match(
      /^[A-Za-z0-9_-]{43}$/m,
    )?.[0];
    expect(key).toBeTruthy();

    await recovery.goto("/cuenta?accion=recuperar");
    await expect(
      recovery.getByRole("heading", { name: "Cambia tu contraseña" }),
    ).toBeVisible();
    await recovery.getByLabel("Correo de tu cuenta").fill(email);
    await recovery
      .getByRole("button", { name: "Enviar código de recuperación" })
      .click();
    await expect(recovery.getByText(/Solicitud recibida/)).toBeVisible();
    await expect(recovery.getByLabel("Correo de tu cuenta")).toHaveValue(email);
    await expect.poll(() => notices(outbox)).toHaveLength(2);
    const reset = (await notices(outbox)).find(
      (message) => message.purpose === "recover",
    );
    if (reset?.purpose !== "recover")
      throw new Error("Falta el mensaje de recuperación.");

    const code = recovery.getByLabel("Código de recuperación");
    const secret = recovery.getByLabel("Nueva contraseña");
    const change = recovery.getByRole("button", {
      name: "Cambiar mi contraseña",
    });
    await code.fill(reset.code);
    await secret.fill(password);
    await change.click();
    await expect(recovery.getByText(/El código es válido/)).toBeVisible();
    await expect(
      recovery.getByRole("link", {
        name: "Solicitar ayuda para recuperar mi cuenta",
      }),
    ).toBeVisible();
    await expect(code).toHaveValue(reset.code);
    await recovery.getByLabel("Clave de respaldo").fill(key!);
    await secret.fill(password);
    await change.click();
    await expect(
      recovery.getByText(/Ya puedes entrar con tu nueva contraseña/),
    ).toBeVisible();
    expect((await page.request.get("/cuenta/datos")).status()).toBe(401);

    await recovery.getByLabel("Correo de la persona adulta").fill(email);
    await recovery.getByLabel("Contraseña", { exact: true }).fill(password);
    await recovery.getByRole("button", { name: "Iniciar sesión" }).click();
    await expect(recovery).toHaveURL(/\/aula\?espacio=/);
    await recovery.goto("/cuenta");
    await expect(
      recovery.getByText("Pendiente de verificación", { exact: false }),
    ).toHaveCount(0);
  } finally {
    await recovery.close();
    await rm(outbox, { force: true });
  }
});

test("la verificación ofrece ayuda al fallar el envío y permite reintentar con otro código", async ({
  page,
}) => {
  const email = "fallo-verificacion-" + randomUUID() + "@example.invalid";
  const outbox = fakeOutbox(email);

  try {
    await registerAdult(page, email, "Ensayo de una entrega fallida");
    await expect.poll(() => notices(outbox)).toHaveLength(1);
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
      .poll(() => notices(outbox))
      .toEqual([
        expect.objectContaining({ purpose: "verify", delivered: false }),
        expect.objectContaining({ purpose: "verify", delivered: false }),
      ]);

    await sendVerification.click();
    await expect(
      page.getByText(/Revisa tu correo\. Si ya tienes un código vigente/),
    ).toBeVisible();
    await expect
      .poll(() => notices(outbox))
      .toEqual([
        expect.objectContaining({ purpose: "verify", delivered: false }),
        expect.objectContaining({ purpose: "verify", delivered: false }),
        expect.objectContaining({ purpose: "verify", delivered: true }),
      ]);
    const [, failed, delivered] = await notices(outbox);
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

test("la invitación enviada por un colegio da acceso docente solo al correo invitado", async ({
  page,
  browser,
  baseURL,
}) => {
  const ownerEmail = "direccion-" + randomUUID() + "@example.invalid";
  const teacherEmail = "docente-" + randomUUID() + "@example.invalid";
  const ownerOutbox = fakeOutbox(ownerEmail);
  const teacherOutbox = fakeOutbox(teacherEmail);
  const school = "Colegio Luciérnaga";
  const teacher = await browser.newPage({ baseURL });

  try {
    await registerAdult(
      page,
      ownerEmail,
      "Ensayo ficticio de dirección",
      school,
    );
    await page.getByRole("link", { name: "Mi espacio lector" }).click();
    await expect(page).toHaveURL(/\/panel\?espacio=/);
    const panel = page.url();
    const team = page.locator("#equipo");
    const invite = team.getByRole("button", {
      name: "Enviar invitación por correo",
    });
    await expect(invite).toHaveCount(0);
    await team.getByRole("link", { name: "Verificar mi correo" }).click();
    await expect(page).toHaveURL(/\/cuenta$/);
    await openMailboxVerification(page);
    await page
      .getByRole("button", { name: "Enviar código de verificación" })
      .click();
    await expect
      .poll(() => notices(ownerOutbox))
      .toEqual([
        expect.objectContaining({
          to: ownerEmail,
          purpose: "verify",
          delivered: true,
        }),
      ]);
    const [verification] = await notices(ownerOutbox);
    await page
      .getByLabel("Código de verificación de correo")
      .fill(verification.code);
    await page.getByRole("button", { name: "Confirmar mi correo" }).click();
    await expect(page.getByText("Tu correo ya está verificado.")).toBeVisible();
    await page.getByRole("link", { name: "Mi espacio lector" }).click();
    await expect(page).toHaveURL(panel);

    await team.getByLabel("Correo de la persona adulta").fill(teacherEmail);
    await invite.click();
    await expect(team.getByRole("status")).toHaveText(
      "Invitación enviada al correo de la persona adulta.",
    );
    await expect(
      team.getByRole("link", { name: "Abrir borrador de correo" }),
    ).toHaveCount(0);
    await expect
      .poll(() => deliveries(teacherOutbox))
      .toEqual([
        {
          to: teacherEmail,
          purpose: "invite",
          delivered: true,
          registrationCode: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
          spaceCode: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
        },
      ]);
    const [mail] = await deliveries(teacherOutbox);
    if (mail.purpose !== "invite" || !mail.registrationCode || !mail.spaceCode)
      throw new Error(
        "La invitación debe incluir los códigos de alta y espacio.",
      );

    await page.getByLabel("Código de espacio").fill(mail.spaceCode);
    await page.getByRole("button", { name: "Aceptar invitación" }).click();
    await expect(
      page.getByText(
        "Revisa el código y entra con el correo que recibió la invitación.",
      ),
    ).toBeVisible();

    await teacher.addInitScript(() =>
      localStorage.setItem("tutorial-visto", "true"),
    );
    await teacher.goto("/cuenta");
    await teacher.getByText("Tengo una invitación", { exact: true }).click();
    await teacher
      .getByRole("link", { name: "Crear una cuenta con mi invitación" })
      .click();
    await teacher
      .getByLabel("Código de invitación")
      .fill(mail.registrationCode);
    await submitRegistration(
      teacher,
      teacherEmail,
      "Ensayo ficticio de docente",
    );
    await expect(teacher).toHaveURL(/\/panel$/);
    await teacher.getByLabel("Código de espacio").fill(mail.spaceCode);
    await teacher.getByRole("button", { name: "Aceptar invitación" }).click();
    const classroom = new URL(panel);
    classroom.pathname = "/aula";
    await expect(teacher).toHaveURL(classroom.href);
    await expect(
      teacher.getByRole("heading", { name: "Aula de lectura" }),
    ).toBeVisible();
    await expect(
      teacher.getByText("Crear grupo o curso", { exact: true }),
    ).toBeVisible();

    await teacher.getByRole("link", { name: "Mi panel", exact: true }).click();
    await expect(teacher).toHaveURL(panel);
    await expect(
      teacher.getByText("Docente · Institución educativa"),
    ).toBeVisible();
    await expect(
      teacher.getByRole("heading", { name: "Equipo docente" }),
    ).toHaveCount(0);
    await expect(
      teacher.getByRole("region", { name: "Muestra de pago" }),
    ).toHaveCount(0);
    await teacher.getByLabel("Código de espacio").fill(mail.spaceCode);
    await teacher.getByRole("button", { name: "Aceptar invitación" }).click();
    await expect(
      teacher.getByText(
        "Revisa el código y entra con el correo que recibió la invitación.",
      ),
    ).toBeVisible();

    await page.reload();
    await expect(
      team.getByRole("listitem").filter({ hasText: teacherEmail }),
    ).toContainText("Docente");
  } finally {
    await teacher.close();
    await Promise.all(
      [ownerOutbox, teacherOutbox].map((outbox) => rm(outbox, { force: true })),
    );
  }
});
