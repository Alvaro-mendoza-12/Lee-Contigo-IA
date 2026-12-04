import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { parentConsentVersion } from "../../servidor-cuentas/parent-consent-policy.mjs";
import { confirmAdultRegistration, operator } from "./helpers/comercial";
import { getEntry } from "./helpers/aula";

async function register(
  page: Page,
  kind: "familia" | "personal" | "institucion",
  mail: string,
) {
  await page.addInitScript(() =>
    localStorage.setItem("tutorial-visto", "true"),
  );
  await page.goto("/cuenta?accion=alta&tipo=" + kind);
  await page.getByLabel("Correo de la persona adulta").fill(mail);
  await page.getByLabel("Nueva contraseña").fill("Contraseña de ensayo local");
  if (kind === "familia")
    await page
      .getByLabel(/Nombre de tu espacio familiar/)
      .fill("Familia de ensayo");
  if (kind === "institucion")
    await page.getByLabel("Nombre de la institución").fill("Colegio de ensayo");
  await confirmAdultRegistration(page);
  await page.getByRole("button", { name: "Crear mi cuenta" }).click();
  await expect(page).toHaveURL(/\/(?:aula|panel)\?espacio=/);
  return new URL(page.url()).searchParams.get("espacio")!;
}

async function verify(page: Page, email: string) {
  await page.goto("/cuenta?destino=verificar");
  const code = operator("admin", "verify-mailbox", email + "\n");
  await page.getByLabel("Código de verificación de correo").fill(code);
  await page.getByRole("button", { name: "Confirmar mi correo" }).click();
  await expect(page.getByText("Tu correo ya está verificado.")).toBeVisible();
}

function consentOperator(command: string, fields: Record<string, string>) {
  return execFileSync(
    process.execPath,
    ["servidor-cuentas/admin.mjs", command, "--confirm"],
    {
      input: JSON.stringify(fields),
      encoding: "utf8",
      env: {
        ...process.env,
        LEECONTIGO_IDENTITY_DB: process.env.LEECONTIGO_E2E_DB,
        LEECONTIGO_REAL_READERS_ENABLED: "1",
        LEECONTIGO_SCHOOL_READERS_ENABLED: "1",
      },
      stdio: ["pipe", "pipe", "pipe"],
    },
  ).trim();
}

test("el tutor comprueba su colegio, autoriza un lector y puede retirar su acceso desde la cuenta", async ({
  page,
  browser,
  baseURL,
}) => {
  const suffix = randomUUID();
  const parentEmail = `tutor-${suffix}@example.invalid`;
  const directorEmail = `direccion-${suffix}@example.invalid`;
  const operatorEmail = `operador-${suffix}@example.invalid`;
  const director = await browser.newPage({ baseURL });
  const reviewer = await browser.newPage({ baseURL });
  const child = await browser.newPage({ baseURL });
  try {
    await page.goto("/colegios");
    await page
      .getByRole("link", { name: "Ver privacidad y permisos escolares" })
      .click();
    await expect(
      page.getByRole("heading", {
        name: "Privacidad y consentimiento escolar",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "administracion@novvinapp.com" }),
    ).toHaveAttribute(
      "href",
      /^mailto:administracion@novvinapp\.com\?subject=/,
    );
    await page.goto("/cuenta/consentimiento-escolar");
    await expect(page).toHaveURL(/\/cuenta\?destino=consentimiento-escolar$/);
    const workspaceId = await register(director, "institucion", directorEmail);
    await verify(director, directorEmail);
    await register(reviewer, "personal", operatorEmail);
    await verify(reviewer, operatorEmail);
    consentOperator("grant-operator", {
      email: operatorEmail,
      operator: "QA-ESCOLAR",
    });
    const classroom = "/aula?espacio=" + workspaceId;
    await director.goto(classroom + "&accion=grupo#crear-grupo");
    await director
      .getByLabel("Nombre del grupo", { exact: true })
      .fill("Grupo Cometa");
    await director.getByLabel("Curso", { exact: true }).fill("Lectura");
    await director.getByRole("button", { name: "Guardar grupo" }).click();
    await expect(
      director.getByText("Cambio guardado.", { exact: true }),
    ).toBeVisible();
    const db = new DatabaseSync(process.env.LEECONTIGO_E2E_DB!, {
      readOnly: true,
    });
    let groupId: string;
    try {
      groupId = String(
        db
          .prepare(
            "SELECT id FROM learning_groups WHERE workspace_id=? AND name=?",
          )
          .get(workspaceId, "Grupo Cometa")?.id ?? "",
      );
    } finally {
      db.close();
    }
    expect(groupId).not.toBe("");
    consentOperator("approve-school-consent", {
      workspaceId,
      directorEmail,
      operatorEmail,
      agreementRef: randomUUID(),
    });
    await register(page, "personal", parentEmail);
    await verify(page, parentEmail);
    const code = consentOperator("issue-school-consent", {
      workspaceId,
      groupId,
      parentEmail,
      operatorEmail,
      evidenceRef: randomUUID(),
    });
    await page.setViewportSize({ width: 320, height: 790 });
    await page.goto("/cuenta/consentimiento-escolar");
    await expect(
      page.getByRole("link", { name: "administracion@novvinapp.com" }),
    ).toHaveAttribute(
      "href",
      /^mailto:administracion@novvinapp\.com\?subject=/,
    );
    await page.getByLabel("Código de autorización escolar").fill(code);
    await page
      .getByRole("button", { name: "Comprobar colegio y grupo" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Colegio de ensayo" }),
    ).toBeVisible();
    await expect(page.getByText(/Grupo: Grupo Cometa/)).toBeVisible();
    await page.getByLabel("Alias del lector").fill("Cometa de prueba");
    const consent = page.getByRole("checkbox", {
      name: /Como madre, padre o tutor legal/,
    });
    await expect(consent).not.toBeChecked();
    await consent.check();
    await page
      .getByRole("button", { name: "Autorizar y crear perfil" })
      .click();
    await expect(page.getByText(/Autorización registrada/)).toBeVisible();
    const privacy = await new AxeBuilder({ page })
      .include("#contenido")
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    expect(privacy.violations.map((v) => v.id)).toEqual([]);
    await director.goto(classroom);
    const entry = await getEntry(director, "Cometa de prueba");
    await child.goto("/aprender");
    await child.getByLabel("Código de estudiante").fill(entry);
    await child.getByRole("button", { name: "Abrir mis lecturas" }).click();
    await expect(
      child.getByRole("heading", { name: "Las lecturas de Cometa de prueba" }),
    ).toBeVisible();
    await page.getByText("Retirar autorización", { exact: true }).click();
    await page
      .getByRole("checkbox", { name: /Confirmo que quiero cerrar el acceso/ })
      .check();
    await page.getByRole("button", { name: "Confirmar retirada" }).click();
    await expect(page.getByText(/Autorización retirada/)).toBeVisible();
    await child.reload();
    await expect(child.getByLabel("Código de estudiante")).toBeVisible();
    const href = await page
      .getByRole("link", { name: "Descargar expediente privado (JSON)" })
      .getAttribute("href");
    const response = await page.request.get(href!);
    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect((await response.json()).profile.alias).toBe("Cometa de prueba");
  } finally {
    await Promise.all([director.close(), reviewer.close(), child.close()]);
  }
});

test("la familia consiente con código privado y puede cortar una sesión lectora vigente", async ({
  page,
  browser,
  baseURL,
}) => {
  const parentEmail = `madre-${randomUUID()}@example.invalid`;
  const operatorEmail = `operador-${randomUUID()}@example.invalid`;
  const space = await register(page, "familia", parentEmail);
  const classroom = "/aula?espacio=" + space;
  const createLink = page.getByRole("link", {
    name: "Registrar a un menor con autorización",
  });
  await expect(createLink).toHaveCount(0);
  await page.goto(classroom + "&accion=lector-real");
  await expect(page.getByLabel("Código de autorización parental")).toHaveCount(
    0,
  );

  const operatorPage = await browser.newPage({ baseURL });
  const child = await browser.newPage({ baseURL });
  try {
    await register(operatorPage, "personal", operatorEmail);
    await verify(operatorPage, operatorEmail);
    consentOperator("grant-operator", {
      email: operatorEmail,
      operator: "QA-LOCAL",
    });
    await verify(page, parentEmail);
    const evidenceRef = randomUUID();
    const consentCode = consentOperator("issue-parent-consent", {
      workspaceId: space,
      parentEmail,
      operatorEmail,
      evidenceRef,
    });
    expect(consentCode).toMatch(/^[A-Za-z0-9_-]{43}$/);

    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(classroom);
    await createLink.click();
    const consentForm = page.getByRole("heading", {
      name: "Registrar a un menor con autorización",
    });
    await expect(consentForm).toBeVisible();
    await expect(
      page.getByRole("link", {
        name: "aviso de privacidad para lectores menores",
      }),
    ).toHaveAttribute("href", "/privacidad/lectores");
    const audit = await new AxeBuilder({ page })
      .include("#nuevo-perfil")
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(audit.violations).toEqual([]);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);

    const alias = "Luciérnaga de ensayo";
    const confirm = page.getByRole("checkbox", {
      name: /Como madre, padre o tutor legal/,
    });
    const code = page.getByLabel("Código de autorización parental");
    const submit = page.getByRole("button", {
      name: "Autorizar y crear perfil",
    });
    await page.getByLabel("Alias del lector").fill(alias);
    await code.fill("z".repeat(43));
    await submit.click();
    await expect(confirm).toBeFocused();
    await confirm.check();
    await submit.click();
    await expect(
      page.getByText(/El código de autorización no está disponible/),
    ).toBeVisible();
    await page.getByLabel("Alias del lector").fill(alias);
    await code.fill(consentCode);
    await confirm.check();
    await submit.click();
    await expect(
      page.getByRole("heading", { name: "Progreso de " + alias }),
    ).toBeVisible();
    const privacy = page.getByRole("region", {
      name: "Consentimiento parental",
    });
    await expect(privacy.getByRole("status")).toHaveText(
      "Autorización vigente.",
    );
    await expect(privacy.getByText(parentConsentVersion)).toBeVisible();
    await expect(page.getByText("Confirmar perfil de ejemplo")).toHaveCount(0);

    const childCode = await getEntry(page, alias);
    await child.goto("/aprender");
    await child.getByLabel("Código de estudiante").fill(childCode);
    await child.getByRole("button", { name: "Abrir mis lecturas" }).click();
    await expect(
      child.getByRole("heading", { name: "Las lecturas de " + alias }),
    ).toBeVisible();
    await page.getByText("Retirar consentimiento", { exact: true }).click();
    const withdraw = page.getByRole("checkbox", {
      name: "Confirmo que quiero retirar esta autorización.",
    });
    await page
      .getByRole("button", { name: "Confirmar retirada del consentimiento" })
      .click();
    await expect(withdraw).toBeFocused();
    await withdraw.check();
    await page
      .getByRole("button", { name: "Confirmar retirada del consentimiento" })
      .click();
    await expect(privacy.getByRole("status")).toHaveText(
      "Consentimiento retirado. El acceso del lector está cerrado.",
    );
    await expect(
      page.getByRole("button", { name: "Crear código de estudiante" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: "Plan y avance semanal" }),
    ).toHaveCount(0);
    const route = new URL(page.url()).search;
    const report = await page.request.get("/aula/informe" + route);
    expect(report.status()).toBe(403);
    const record = await page.request.get("/aula/expediente" + route);
    expect(record.ok()).toBe(true);
    const body = await record.text();
    expect(body).toContain(parentConsentVersion);
    expect(body).not.toContain(evidenceRef);
    expect(body).not.toContain(consentCode);
    await child.reload();
    await expect(child.getByLabel("Código de estudiante")).toBeVisible();
  } finally {
    await operatorPage.close();
    await child.close();
  }
});

test("el colegio mantiene el entorno de ejemplo con el piloto familiar habilitado", async ({
  page,
}) => {
  const email = `colegio-${randomUUID()}@example.invalid`;
  const space = await register(page, "institucion", email);
  await verify(page, email);
  await page.goto("/aula?espacio=" + space + "&accion=lector-real");
  await expect(
    page.getByRole("heading", { name: "Aula de lectura" }),
  ).toBeVisible();
  await expect(page.getByLabel("Código de autorización parental")).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("link", { name: "Registrar a un menor con autorización" }),
  ).toHaveCount(0);
});
