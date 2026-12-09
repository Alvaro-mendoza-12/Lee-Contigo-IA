import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { confirmAdultRegistration } from "./helpers/comercial";

const password = "Frase de ensayo para cuentas directas";
const temporaryPassword = "Temporal de ensayo 2026";
const suffix = randomUUID() + "@example.invalid";

async function audit(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(result.violations).toEqual([]);
}

test("la docente creada por el titular cambia su contraseña y da acceso con usuario a un lector", async ({
  browser,
  baseURL,
}) => {
  // The owner creates the teacher account directly. The panel that calls it lives elsewhere.
  const seed = `
    import { openAccounts } from "./servidor-cuentas/store.mjs";
    import { registrationPolicies } from "./servidor-cuentas/registration-policies.mjs";
    import { randomUUID } from "node:crypto";
    const db=openAccounts(process.env.LEECONTIGO_IDENTITY_DB);
    const [suffix,password,temporaryPassword]=process.argv.slice(1);
    try {
      const email="titular-"+suffix;
      const owner=await db.execute("register",{email,password,inviteCode:db.issue("invite",email),adult:true,...registrationPolicies});
      const rpc=(op,input,action="workspace")=>db.execute(action,{sessionToken:owner.sessionToken,operation:op,input});
      const {workspaceId}=await rpc("create",{name:"Colegio de cuentas directas",kind:"school"});
      db.grantPilot({workspaceId,seats:5,days:10,reference:randomUUID(),operator:"QA"});
      const teacher=await rpc("create-member",{workspaceId,email:"docente-"+suffix,role:"teacher",temporaryPassword});
      await rpc("group",{workspaceId,name:"Tercero A",course:"Lectura",responsible:teacher.subject,creationId:randomUUID()},"learning");
      console.log(JSON.stringify({workspaceId,created:teacher.created}));
    } finally { db.close(); }`;
  const { created } = JSON.parse(
    execFileSync(
      process.execPath,
      ["--input-type=module", "-e", seed, suffix, password, temporaryPassword],
      {
        env: { ...process.env, LEECONTIGO_IDENTITY_DB: process.env.LEECONTIGO_E2E_DB },
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      },
    ),
  );
  expect(created).toBe(true);

  const adult = await browser.newContext({ baseURL });
  const reader = await browser.newContext({ baseURL });
  try {
    const page = await adult.newPage();
    await page.addInitScript(() => localStorage.setItem("tutorial-visto", "true"));
    await page.goto("/cuenta");
    await page.getByLabel("Correo de la persona adulta").fill("docente-" + suffix);
    await page.getByLabel("Contraseña", { exact: true }).fill(temporaryPassword);
    await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
    await expect(page).toHaveURL(/\/cuenta\/nueva-clave$/);
    await expect(page.getByRole("heading", { name: "Elige tu contraseña" })).toBeVisible();
    await audit(page);
    // No other adult page opens before the change.
    for (const path of ["/aula", "/cuenta", "/acceso"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/cuenta\/nueva-clave$/);
    }
    await page.getByLabel("Nueva contraseña", { exact: true }).fill(temporaryPassword);
    await page.getByLabel("Repite la nueva contraseña").fill(temporaryPassword);
    await confirmAdultRegistration(page);
    await page.getByRole("button", { name: "Guardar contraseña y continuar" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
      "Elige una contraseña distinta de la temporal que recibiste.",
    );
    await page.getByLabel("Nueva contraseña", { exact: true }).fill(password);
    await page.getByLabel("Repite la nueva contraseña").fill(password + "!");
    await page.getByRole("button", { name: "Guardar contraseña y continuar" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toHaveText("Las dos contraseñas no coinciden.");
    await page.getByLabel("Nueva contraseña", { exact: true }).fill(password);
    await page.getByLabel("Repite la nueva contraseña").fill(password);
    await page.getByRole("button", { name: "Guardar contraseña y continuar" }).click();
    await expect(page).toHaveURL(/\/aula\?espacio=/);
    await expect(page.getByRole("heading", { name: "Aula de lectura", level: 1 })).toBeVisible();

    const username = "sol." + randomBytes(4).toString("hex");
    await page.getByText("Añadir lector", { exact: true }).click();
    const form = page.locator("form").filter({ has: page.getByRole("button", { name: "Guardar lector" }) });
    await form.getByLabel("Alias del lector").fill("Girasol");
    await form.getByRole("checkbox", { name: /Este lector es ficticio/ }).check();
    await form.getByLabel("Usuario del lector").fill(username.toUpperCase());
    await form.getByLabel("Contraseña del lector").fill("sol123");
    await form.getByRole("button", { name: "Guardar lector" }).click();
    await expect(form.getByText("Lector guardado. Usuario: " + username + ".")).toBeVisible();
    await page.getByRole("link", { name: "Ver progreso de Girasol" }).click();
    const access = page.getByRole("region", { name: "Acceso del lector" });
    await expect(access).toContainText("Usuario para entrar: " + username);
    await page.getByText("Restablecer contraseña", { exact: true }).click();
    await page.getByLabel("Nueva contraseña del lector").fill("luna456");
    await page.getByRole("button", { name: "Guardar nueva contraseña" }).click();
    await expect(
      page.getByText("Acceso guardado. Usuario: " + username + ". Entrega la contraseña solo a este lector."),
    ).toBeVisible();
    await audit(page);

    const child = await reader.newPage();
    await child.setViewportSize({ width: 320, height: 640 });
    await child.goto("/aprender");
    await audit(child);
    const login = child.getByRole("button", { name: "Entrar a mis lecturas" });
    await expect(login).toBeInViewport();
    await expect(child.getByLabel("Código de estudiante")).toBeVisible();
    await child.getByLabel("Tu usuario").fill(username);
    await child.getByLabel("Tu contraseña").fill("sol123");
    await login.click();
    await expect(child.getByRole("main").getByRole("alert")).toHaveText(
      "Revisa tu usuario y tu contraseña. Si no los recuerdas, pide ayuda a tu acompañante.",
    );
    await expect(child.getByLabel("Tu usuario")).toHaveValue(username);
    await child.getByLabel("Tu contraseña").fill("luna456");
    await login.click();
    await expect(child.getByRole("heading", { name: "Las lecturas de Girasol" })).toBeVisible();
    expect(await child.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  } finally {
    await adult.close();
    await reader.close();
  }
});
