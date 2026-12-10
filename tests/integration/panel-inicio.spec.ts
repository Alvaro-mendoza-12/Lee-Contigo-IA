import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { expect, test } from "@playwright/test";
import { confirmAdultRegistration, operator } from "./helpers/comercial";

test("la dirección avanza de su primer grupo a una lectura y verifica el correo antes de invitar", async ({
  page,
}, info) => {
  const email = "inicio-colegio-" + randomUUID() + "@example.invalid";
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() =>
    localStorage.setItem("tutorial-visto", "true"),
  );
  await page.goto("/cuenta?accion=alta&tipo=institucion");
  await page.getByLabel("Nombre de la institución").fill("Colegio Nube");
  await page.getByLabel("Correo de la persona adulta").fill(email);
  await page.getByLabel("Nueva contraseña").fill("Una clave de ensayo local");
  await confirmAdultRegistration(page);
  await page.getByRole("button", { name: "Crear mi cuenta" }).click();
  await expect(page).toHaveURL(/\/panel\?espacio=/);
  await expect(
    page.getByRole("heading", { name: "Colegio Nube" }),
  ).toBeVisible();
  await expect(page.locator("#licencias")).toContainText(
    "Prueba institucional",
  );
  await expect(page.locator("#licencias")).toContainText(
    "0 de 30 plazas ocupadas",
  );
  await page.screenshot({
    path: info.outputPath("inicio-390.png"),
    fullPage: true,
  });
  const start = page.getByRole("region", {
    name: "Prepara la primera lectura",
  });
  await expect(
    start.getByRole("link", { name: "Crear primer grupo" }),
  ).toBeVisible();
  await expect(start.locator('[aria-current="step"]')).toHaveText("Grupo");
  const panel = page.url();

  const menu = page.getByRole("button", { name: "Menú del panel" });
  const sidebar = page.getByRole("navigation", { name: "Menú del panel" });
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await menu.click();
  const drawer = page.getByRole("dialog", { name: "Menú del panel" });
  await expect(drawer).toBeVisible();
  expect(await drawer.boundingBox()).toMatchObject({ x: 0, y: 0, height: 844 });
  await expect(
    sidebar.getByRole("link", { name: "Resumen", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await page.screenshot({
    path: info.outputPath("menu-movil-390.png"),
    style: "nextjs-portal { display: none; }",
  });
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await expect(drawer).toBeHidden();
  await menu.click();
  await sidebar
    .getByRole("link", { name: "Equipo docente", exact: true })
    .click();
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await expect(menu).toContainText("Equipo docente");
  await expect(page.getByRole("button", { name: "Crear docente" })).toHaveCount(
    0,
  );
  const team = page.locator("#equipo");
  await team.getByRole("link", { name: "Verificar mi correo" }).click();
  await expect(page).toHaveURL(/\/cuenta/);
  await page
    .getByLabel("Código de verificación de correo")
    .fill(operator("admin", "verify-mailbox", email + "\n"));
  await page.getByRole("button", { name: "Confirmar mi correo" }).click();
  await expect(page.getByText("Tu correo ya está verificado.")).toBeVisible();

  await page.goto(panel + "&seccion=equipo");
  await expect(
    team.getByRole("button", { name: "Crear docente" }),
  ).toBeVisible();
  await page.goto(panel);
  await start.getByRole("link", { name: "Crear primer grupo" }).click();
  await expect(page).toHaveURL(/\/aula\?.*#crear-grupo$/);
  await expect(
    page.getByLabel("Nombre del grupo", { exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Nombre del grupo", { exact: true })
    .fill("Grupo Colibrí");
  await page.getByLabel("Curso", { exact: true }).fill("Lectura inicial");
  await page.getByRole("button", { name: "Guardar grupo" }).click();
  await expect(
    page.getByText("Cambio guardado.", { exact: true }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Mi panel", exact: true }).click();
  await expect(page).toHaveURL(panel);
  await expect(start.locator('[aria-current="step"]')).toHaveText(
    "Lector ficticio",
  );
  await start.getByRole("link", { name: "Añadir lector ficticio" }).click();
  await expect(page).toHaveURL(/\/aula\?.*#crear-lector$/);
  await page.getByLabel("Alias del lector").fill("Nube");
  await page.getByRole("checkbox", { name: /Este lector es ficticio/ }).check();
  await page.getByRole("button", { name: "Guardar lector" }).click();
  await expect(
    page.getByText("Cambio guardado.", { exact: true }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Mi panel", exact: true }).click();
  await expect(page).toHaveURL(panel);
  await expect(start.locator('[aria-current="step"]')).toHaveText(
    "Primera lectura",
  );
  await start.getByRole("link", { name: "Preparar primera lectura" }).click();
  await expect(page).toHaveURL(/\/aula\?.*#preparar$/);
  const preparation = page.locator("#preparar");
  await preparation.getByLabel("Material de partida").selectOption("inicial");
  await preparation
    .getByRole("checkbox", { name: /Es material de LeeContigo/ })
    .check();
  await preparation.getByRole("button", { name: "Asignar lectura" }).click();
  await expect(
    preparation.getByText("Lectura asignada.", { exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Mi panel", exact: true }).click();
  await expect(page).toHaveURL(panel);
  await expect(start).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Actividad del colegio" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);

  await page.setViewportSize({ width: 1440, height: 1000 });
  const summary = page.getByRole("heading", {
    name: "Administración del colegio",
  });
  await expect(sidebar).toBeVisible();
  const rail = sidebar.locator("..");
  expect(await rail.boundingBox()).toMatchObject({ x: 0, y: 0, height: 1000 });
  await expect(rail).toHaveCSS("width", "256px");
  expect((await sidebar.boundingBox())!.x).toBeLessThan(
    (await summary.boundingBox())!.x,
  );
  const column = await sidebar.evaluate((nav) => {
    const frame = nav.closest("aside")!.parentElement!;
    const header = document.querySelector(".site-header .header-inner")!;
    return {
      frameLeft: frame.getBoundingClientRect().left,
      headerLeft: header.getBoundingClientRect().left,
    };
  });
  expect(Math.abs(column.frameLeft - column.headerLeft)).toBeLessThanOrEqual(2);
  const header = page.getByRole("banner");
  await expect(
    header.getByRole("link", { name: "Biblioteca", exact: true }),
  ).toHaveAttribute("href", "/biblioteca");
  await expect(
    header.getByRole("link", { name: "Mi perfil", exact: true }),
  ).toBeVisible();
  await page.mouse.move(0, 0);
  await page.screenshot({
    path: info.outputPath("panel-izquierdo-1440.png"),
    style: "nextjs-portal { display: none; }",
  });
  const expandedLeft = (await summary.boundingBox())!.x;
  await page.getByRole("button", { name: "Plegar menú" }).click();
  const expand = page.getByRole("button", { name: "Expandir menú" });
  await expect(expand).toHaveAttribute("aria-expanded", "false");
  await expect(rail).toHaveCSS("width", "72px");
  await expect
    .poll(async () => (await summary.boundingBox())!.x)
    .toBeLessThan(expandedLeft - 120);

  const home = sidebar.getByRole("link", { name: "Resumen", exact: true });
  const hint = home.getByText("Resumen", { exact: true });
  await expect(hint).toBeHidden();
  await page.keyboard.press("Tab");
  await expect(home).toBeFocused();
  await expect(hint).toBeVisible();
  expect((await hint.boundingBox())!.x).toBeGreaterThan(72);
  await page.keyboard.press("Escape");
  await expect(hint).toBeHidden();
  await home.hover();
  await expect(hint).toBeVisible();
  await page.screenshot({
    path: info.outputPath("panel-etiqueta-1440.png"),
    style: "nextjs-portal { display: none; }",
  });
  await page.keyboard.press("Escape");
  await page.mouse.move(320, 10);
  await page.screenshot({
    path: info.outputPath("panel-iconos-1440.png"),
    style: "nextjs-portal { display: none; }",
  });
  await page.evaluate(() =>
    window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }),
  );
  expect(await rail.boundingBox()).toMatchObject({ x: 0, y: 0, height: 1000 });
  const activities = sidebar.getByRole("link", {
    name: "Actividades y materiales",
  });
  await activities.click();
  await expect(activities).toHaveAttribute("aria-current", "page");
  await expect(expand).toBeVisible();
  await page.reload();
  await expect(expand).toHaveAttribute("aria-expanded", "false");
  await expand.click();
  await expect(page.getByRole("button", { name: "Plegar menú" })).toBeVisible();
  await expect(rail).toHaveCSS("width", "256px");
  await expect(
    page.getByRole("heading", { name: "Lectores y grupos" }),
  ).toHaveCount(0);
  const followUp = sidebar.getByRole("link", { name: "Seguimiento" });
  await followUp.click();
  await expect(followUp).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("heading", { name: "Acompañar al grupo" }),
  ).toBeVisible();
  expect(new URL(page.url()).searchParams.get("espacio")).toBe(
    new URL(panel).searchParams.get("espacio"),
  );

  const space = new URL(panel).searchParams.get("espacio")!;
  const db = new DatabaseSync(process.env.LEECONTIGO_E2E_DB!);
  try {
    expect(
      db
        .prepare(
          "UPDATE workspace_starter_terms SET ends_at=? WHERE workspace_id=?",
        )
        .run(Date.now() - 1, space).changes,
    ).toBe(1);
  } finally {
    db.close();
  }
  await page.goto(panel);
  const plan = page.locator("#licencias");
  await expect(plan).toContainText("Colegio gratuito");
  await expect(plan).toContainText("1 de 30 plazas ocupadas");
  await expect(
    plan.getByRole("link", { name: "Cotizar plan escolar" }),
  ).toHaveAttribute("href", "/colegios#estimate-title");
  await plan.getByRole("link", { name: "Abrir el aula de lectura" }).click();
  await expect(
    page.getByText("El plan alcanzó su cupo de grupos", { exact: false }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Guardar grupo" })).toHaveCount(
    0,
  );
  await expect(
    page.getByText("Grupo Colibrí", { exact: true }).first(),
  ).toBeVisible();
});
