import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { openAccount, grantPilot } from "./helpers/comercial";
import { addReader } from "./helpers/aula";

test("la dirección consulta plazas y grupos; el aula encuentra perfiles por actividad y alias", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openAccount(page, "tableros-" + randomUUID() + "@example.test");
  await page.getByLabel("Nombre del espacio").fill("Colegio Mirador");
  await page.getByLabel("Tipo de espacio").selectOption("school");
  await page.getByRole("button", { name: "Crear espacio" }).click();
  await grantPilot(page, 25);
  const panel = page.url();
  await expect(
    page.getByRole("meter", { name: "Ocupación de plazas" }),
  ).toHaveAttribute("value", "0");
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
  await page.getByRole("link", { name: "Ver progreso de Ámbar" }).click();
  await expect(
    page.getByRole("link", { name: "Ruta individual y próxima lectura" }),
  ).toHaveAttribute("href", /\/aula\/ruta\?espacio=.+&perfil=.+/);
  await page.goto(panel);
  await expect(page.getByRole("row", { name: /Bosque Lectura/ })).toContainText(
    "0 / 0",
  );
  await expect(page.getByRole("meter",{name:"Ocupación de plazas"})).toHaveAttribute("value", "1");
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
  await page.screenshot({path:image, animations:"disabled"});
  await info.attach("Administración en móvil", {
    path: image,
    contentType: "image/png",
  });
  await page.goto("/panel?espacio=" + randomUUID());
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Ese espacio no está disponible",
  );
  await expect(page.getByRole("meter",{name:"Ocupación de plazas"})).toHaveCount(0);
});
