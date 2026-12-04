import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { grantPilot, openAccount } from "./helpers/comercial";
import { addReader } from "./helpers/aula";

test("el acompañamiento muestra el historial y la meta del lector elegido y exige sesión adulta", async ({
  page,
  browser,
}) => {
  const alias = "Luna";
  await openAccount(page, "acompanar-" + randomUUID() + "@example.test");
  await page.getByLabel("Nombre del espacio").fill("Casa Jacarandá");
  await page.getByLabel("Tipo de espacio").selectOption("family");
  await page.getByRole("button", { name: "Crear espacio" }).click();
  await grantPilot(page, 3);
  const space = new URL(page.url()).searchParams.get("espacio")!;
  await page.goto("/aula?espacio=" + space);
  await addReader(page, alias, "fluidez");
  await addReader(page, "Sol", "inicial");
  await page.goto("/acompanar?espacio=" + space);
  await expect(
    page.getByText("Selecciona un lector de este espacio"),
  ).toBeVisible();
  await page.getByLabel("Lector que acompañas").selectOption({ label: alias });
  await page.getByRole("button", { name: "Ver seguimiento" }).click();
  await expect(
    page.getByRole("heading", { name: "El recorrido de Luna" }),
  ).toBeVisible();
  await expect(
    page.getByText("Aún no hay actividades terminadas.", { exact: false }),
  ).toBeVisible();
  const privateUrl = page.url();
  await expect(
    page.getByRole("link", { name: "Ver la ruta individual" }),
  ).toHaveAttribute("href", /\/aula\/ruta\?espacio=.*&perfil=/);
  const axe = await new AxeBuilder({ page })
    .include("#contenido")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  await page.getByRole("link", { name: "Consultar y ajustar la meta" }).click();
  await expect(page).toHaveURL(/\/aula\/semana\?espacio=.*&perfil=/);
  await page.goto("/acompanar?espacio=" + space + "&perfil=" + randomUUID());
  await expect(
    page.getByRole("heading", { name: "El recorrido de Luna" }),
  ).toHaveCount(0);
  const guest = await browser.newContext({
    baseURL: new URL(privateUrl).origin,
  });
  try {
    const empty = await guest.newPage();
    await empty.goto(privateUrl);
    await expect(empty).toHaveURL(/\/cuenta/);
    await expect(
      empty.getByRole("heading", { name: "Mis lectores" }),
    ).toHaveCount(0);
    await expect(
      empty.getByRole("heading", { name: "Preparen su momento juntos" }),
    ).toHaveCount(0);
  } finally {
    await guest.close();
  }
});
