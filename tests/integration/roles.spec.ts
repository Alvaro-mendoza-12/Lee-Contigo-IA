import { expect, test, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";

const password = "Frase de ensayo para distintos roles";
const suffix = randomUUID() + "@example.invalid";
const address = (role: string) => role + "-" + suffix;
const env = () => ({
  ...process.env,
  LEECONTIGO_IDENTITY_DB: process.env.LEECONTIGO_E2E_DB,
});

async function signIn(page: Page, role: string) {
  await page.addInitScript(() =>
    localStorage.setItem("tutorial-visto", "true"),
  );
  await page.goto("/cuenta");
  await page.getByLabel("Correo de la persona adulta").fill(address(role));
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page
    .getByRole("button", { name: "Iniciar sesión", exact: true })
    .click();
}

test("los cinco perfiles acceden a su panel; el selector y los informes comprueban el permiso vigente", async ({
  browser,
  baseURL,
}) => {
  const seed = `
    import { openAccounts } from "./servidor-cuentas/store.mjs";
    import { registrationPolicies } from "./servidor-cuentas/registration-policies.mjs";
    import { randomUUID } from "node:crypto";
    const db=openAccounts(process.env.LEECONTIGO_IDENTITY_DB);
    const [suffix,password]=process.argv.slice(1);
    const accounts={};
    const email=r=>r+"-"+suffix;
    const rpc=(r,op,input={},action="workspace")=>db.execute(action,{sessionToken:accounts[r].sessionToken,operation:op,input});
    try {
      for (const r of ["centro","familiar","docente","tutor","operador"]) accounts[r]=await db.execute("register",{email:email(r),password,inviteCode:db.issue("invite",email(r)),adult:true,...registrationPolicies});
      const school=(await rpc("centro","create",{name:"Colegio del ensayo",kind:"school"})).workspaceId;
      const family=(await rpc("familiar","create",{name:"Familia del ensayo",kind:"family"})).workspaceId;
      for (const workspaceId of [school,family]) db.grantPilot({workspaceId,seats:3,days:10,reference:randomUUID(),operator:"QA"});
      for(const [owner,role,member,workspaceId] of [["centro","teacher","docente",school],["familiar","guardian","tutor",family],["familiar","guardian","centro",family]]) {
        const invite=await rpc(owner,"invite",{workspaceId,role,email:email(member)});
        await rpc(member,"accept",{code:invite.code});
      }
      const profile=await rpc("familiar","profile",{workspaceId:family,alias:"Lector de prueba",level:"fluidez",synthetic:true,creationId:randomUUID()},"learning");
      const {code}=await rpc("familiar","entry",{workspaceId:family,profileId:profile.id},"learning");
      console.log(JSON.stringify({school,family,code}));
    } finally { db.close(); }`;
  const { school, family, code } = JSON.parse(
    execFileSync(
      process.execPath,
      ["--input-type=module", "-e", seed, suffix, password],
      { env: env(), encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    ),
  );
  const designation = (grant: boolean) =>
    execFileSync(
      process.execPath,
      [
        "servidor-cuentas/admin.mjs",
        grant ? "grant-operator" : "revoke-operator",
        "--confirm",
      ],
      {
        env: env(),
        input: JSON.stringify({ email: address("operador"), operator: "QA" }),
        stdio: ["pipe", "pipe", "pipe"],
      },
    );
  designation(true);
  const general = await browser.newPage({ baseURL });
  try {
    expect((await general.request.get("/operacion/informe")).status()).toBe(
      401,
    );
    await signIn(general, "operador");
    await expect(general).toHaveURL(/\/operacion$/);
    await expect(
      general.getByRole("heading", { name: "Operaciones de LeeContigo" }),
    ).toBeVisible();
    const report = await general.request.get("/operacion/informe");
    expect(report.status()).toBe(200);
    expect(report.headers()["cache-control"]).toContain("no-store");
    expect((await report.json()).activePilotLicenses).toBeGreaterThanOrEqual(2);
    const second = await browser.newPage({ baseURL });
    try {
      await signIn(second, "operador");
      await expect(second).toHaveURL(/\/operacion$/);
      await general.goto("/cuenta");
      await general
        .getByRole("button", { name: "Cerrar las otras sesiones" })
        .click();
      await expect(general.getByRole("status")).toContainText(
        "otros dispositivos",
      );
      expect((await second.request.get("/operacion/informe")).status()).toBe(
        401,
      );
      expect((await general.request.get("/operacion/informe")).status()).toBe(
        200,
      );
    } finally {
      await second.close();
    }
    designation(false);
    expect((await general.request.get("/operacion/informe")).status()).toBe(
      401,
    );
  } finally {
    await general.close();
  }
  for (const [role, workspace] of [
    ["familiar", family],
    ["tutor", family],
    ["docente", school],
    ["centro", school],
  ]) {
    const page = await browser.newPage({ baseURL });
    try {
      await signIn(page, role);
      if (role === "centro") {
        await expect(
          page.getByRole("heading", { name: "Elige tu espacio" }),
        ).toBeVisible();
        await page.getByRole("link", { name: /Colegio del ensayo/ }).click();
      }
      await expect(page).toHaveURL(
        new RegExp(
          (role === "centro" ? "/panel" : "/aula") +
            "\\?espacio=" +
            workspace +
            "$",
        ),
      );
      expect((await page.request.get("/operacion/informe")).status()).toBe(403);
      if (role === "docente") {
        await page.goto("/acceso?espacio=" + family);
        await expect(
          page.getByRole("link", { name: /Familia del ensayo/ }),
        ).toHaveCount(0);
      }
    } finally {
      await page.close();
    }
  }
  const child = await browser.newPage({ baseURL });
  try {
    await child.addInitScript(() =>
      localStorage.setItem("tutorial-visto", "true"),
    );
    await child.goto("/aprender");
    await child.getByLabel("Código de estudiante").fill(code);
    await child.getByRole("button", { name: "Abrir mis lecturas" }).click();
    await expect(
      child.getByRole("heading", { name: "Las lecturas de Lector de prueba" }),
    ).toBeVisible();
    expect((await child.request.get("/cuenta/datos")).status()).toBe(401);
    expect((await child.request.get("/operacion/informe")).status()).toBe(401);
  } finally {
    await child.close();
  }
});
