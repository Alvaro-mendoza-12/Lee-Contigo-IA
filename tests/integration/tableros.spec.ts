import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { openAccount, grantPilot } from "./helpers/comercial";
import { addReader, assignSample } from "./helpers/aula";

test("la dirección consulta plazas y grupos; el aula encuentra perfiles por actividad y alias", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openAccount(page, "tableros-" + randomUUID() + "@example.test");
  await page.getByLabel("Nombre del espacio").fill("Colegio Mirador");
  await page.getByLabel("Tipo de espacio").selectOption("school");
  await page.getByRole("button", { name: "Crear espacio" }).click();
  await grantPilot(page, 25);
  const panel = new URL(page.url());
  panel.searchParams.delete("hecho");
  await expect(
    page.getByRole("meter", { name: "Ocupación de plazas" }),
  ).toHaveAttribute("value", "0");
  await page
    .getByRole("link", { name: "Gestionar equipo", exact: true })
    .click();
  await expect(page).toHaveURL(panel.href + "&seccion=equipo#equipo");
  await expect(
    page.getByRole("region", { name: "Personas con acceso" }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Dar acceso a un docente" }),
  ).toBeVisible();
  await page.goto(panel.href);
  await page.getByRole("link", { name: "Abrir el aula de lectura" }).click();
  await expect(
    page.getByRole("heading", { name: "Mesa docente" }),
  ).toBeVisible();
  await page.getByText("Crear grupo o curso", { exact: true }).click();
  await page.getByLabel("Nombre del grupo", { exact: true }).fill("Bosque");
  await page.getByLabel("Curso", { exact: true }).fill("Lectura");
  await page.getByRole("button", { name: "Guardar grupo" }).click();
  await expect(page.getByText("Editar grupo Bosque")).toBeVisible();
  await addReader(page, "Ámbar", "fluidez");
  const groupReport = page.getByRole("link", {
    name: "Descargar avance de Bosque (CSV)",
  });
  const csv = await page.request.get((await groupReport.getAttribute("href"))!);
  expect(csv.status()).toBe(200);
  expect(csv.headers()["content-disposition"]).toContain("informe-grupo.csv");
  expect(await csv.text()).toContain('"Bosque","Lectura","1","0","0","0","0"');
  expect(await csv.text()).not.toContain("Ámbar");
  await page.getByRole("link", { name: "Ver lectores de Bosque" }).click();
  await expect(page).toHaveURL(/grupo=.+#directorio-lectores$/);
  await expect(page.getByLabel("Filtrar por grupo")).not.toHaveValue("");
  await page.getByLabel("Buscar por alias").fill("ambar");
  await page.getByLabel("Actividad del lector").selectOption("new");
  await expect(
    page.getByRole("link", { name: "Ver progreso de Ámbar" }),
  ).toBeVisible();
  await page.getByLabel("Actividad del lector").selectOption("pending");
  await expect(
    page.getByRole("link", { name: "Ver progreso de Ámbar" }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Quitar filtros y ver el directorio" })
    .click();
  await assignSample(page, "fluidez", "Grupo completo · Bosque");
  await expect(
    page.getByRole("meter", { name: "Avance de Bosque" }),
  ).toHaveAttribute("max", "1");
  const withAssignment = await page.request.get(
    (await groupReport.getAttribute("href"))!,
  );
  expect(await withAssignment.text()).toContain(
    '"Bosque","Lectura","1","1","0","1","0"',
  );
  const groupAudit = await new AxeBuilder({ page })
    .include('ul[aria-label="Avance por grupo"]')
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(groupAudit.violations).toEqual([]);
  const groupFilter = page.getByLabel("Filtrar por grupo");
  const activityFilter = page.getByLabel("Actividad del lector");
  const aliasSearch = page.getByLabel("Buscar por alias");
  const [bosque] = await groupFilter.selectOption({
    label: "Bosque · Lectura",
  });
  await activityFilter.selectOption("pending");
  await aliasSearch.fill("ambar");
  await page.getByRole("link", { name: "Ver progreso de Ámbar" }).click();
  await expect(
    page.getByRole("heading", { name: "Progreso de Ámbar" }),
  ).toBeVisible();
  await expect(page).toHaveURL(
    (url) =>
      url.hash === "#perfil" &&
      url.searchParams.get("grupo") === bosque &&
      url.searchParams.get("actividad") === "pending" &&
      !url.href.includes("ambar"),
  );
  await expect(
    page.getByRole("link", { name: "Ruta individual y próxima lectura" }),
  ).toHaveAttribute("href", /\/aula\/ruta\?espacio=.+&perfil=.+/);
  await page
    .getByRole("link", { name: "Volver al directorio de lectores" })
    .click();
  await expect(page).toHaveURL(
    (url) =>
      url.hash === "#directorio-lectores" && !url.searchParams.has("perfil"),
  );
  await expect(groupFilter).toHaveValue(bosque);
  await expect(activityFilter).toHaveValue("pending");
  await expect(aliasSearch).toHaveValue("ambar");
  await page.reload();
  await expect(groupFilter).toHaveValue(bosque);
  await expect(activityFilter).toHaveValue("pending");
  await expect(
    page.getByRole("link", { name: "Ver progreso de Ámbar" }),
  ).toBeVisible();
  await page.goto(panel.href);
  await expect(page.getByRole("row", { name: /Bosque Lectura/ })).toContainText(
    "0 / 1",
  );
  await expect(
    page.getByRole("region", { name: "Actividad del colegio" }),
  ).toContainText("De 1 asignada");
  await expect(
    page.getByRole("meter", { name: "Ocupación de plazas" }),
  ).toHaveAttribute("value", "1");
  await page.getByLabel("Curso del informe").selectOption("Lectura");
  await page.getByRole("button", { name: "Filtrar informe" }).click();
  await expect(page).toHaveURL(/curso=Lectura/);
  await expect(page.getByRole("row", { name: /Bosque Lectura/ })).toBeVisible();
  const audit = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(
    audit.violations.map((v) => ({
      id: v.id,
      targets: v.nodes.map((n) => n.target),
    })),
  ).toEqual([]);
  const image = info.outputPath("informe-institucional-movil.png");
  await page.getByLabel("Curso del informe").scrollIntoViewIfNeeded();
  await page.screenshot({ path: image, animations: "disabled" });
  await info.attach("Administración en móvil", {
    path: image,
    contentType: "image/png",
  });
  await page
    .getByRole("table", { name: "Actividad de los lectores activos por aula" })
    .getByRole("link", { name: "Bosque", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Habilidades de Bosque" }),
  ).toBeVisible();
  await page.goto("/panel?espacio=" + randomUUID());
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Ese espacio no está disponible",
  );
  await expect(
    page.getByRole("meter", { name: "Ocupación de plazas" }),
  ).toHaveCount(0);
});
