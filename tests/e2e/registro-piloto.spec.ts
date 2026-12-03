import { expect, test } from "@playwright/test";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
test("El registro offline mantiene la demo gratuita separada y permite respaldarla e importarla", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(pathToFileURL(resolve("docs/registro-cohortes.html")).href);
  await expect(page.locator("#lectura")).toContainText("no hay cierres");
  await expect(page.locator("#cierre")).toHaveValue("demo");
  await expect(page.locator("#bruto")).toBeHidden();
  for (const [field, value] of Object.entries({
    demos: "2",
    cortesias: "1",
    sesiones_demo: "4",
    gasto_demo: "3.25",
  }))
    await page.locator('input[id="' + field + '"]').fill(value);
  await page.locator("#guardar").click();
  await expect(page.locator("#lista tbody tr")).toHaveCount(1);
  await expect(page.locator("#cards")).toContainText("0/0");
  await expect(page.locator("#resumenDemo")).toContainText(
    "Costo de uso gratuito",
  );
  const downloadEvent = page.waitForEvent("download");
  await page.locator("#exportar").click();
  const download = await downloadEvent;
  const tmp = await download.path();
  expect(tmp).toBeTruthy();
  await page.reload();
  await expect(page.locator("#lista tbody tr")).toHaveCount(0);
  await page.locator("#importar").setInputFiles(tmp!);
  await expect(page.locator("#aplicar")).toBeEnabled();
  await page.locator("#aplicar").click();
  await expect(page.locator("#lista tbody tr")).toHaveCount(1);
  await page.locator("#lista button").first().click();
  await page.locator('input[id="sesiones_demo"]').fill("5");
  await page.locator("#guardar").click();
  await expect(page.locator("#lista tbody tr")).toHaveCount(1);
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBeTruthy();
  expect(errors).toEqual([]);
});

test("El cierre distingue una venta futura de su costo y contrasta caja en PEN", async ({
  page,
}) => {
  await page.goto(pathToFileURL(resolve("docs/registro-cohortes.html")).href);
  await page.locator("#cohorte").fill("2025-01");
  await page.locator("#mes").fill("2025-01");
  await page.locator("#cierre").selectOption("cerrado");
  for (const [field, value] of Object.entries({
    ofertas: 4,
    altas: 1,
    vencen: 0,
    renuevan: 0,
    pagos: 1,
    cuentas_mes: 1,
    bruto: 19.9,
    devoluciones: 0,
    ingreso: 17,
    comision: 2,
    tecnologia: 0.5,
    contenido: 0.5,
    soporte: 1,
    captacion: 5,
  }))
    await page.locator("#" + field).fill(String(value));
  await page.locator("#guardar").click();
  await expect(page.locator("#cards")).toContainText("25 % · 1/4");
  await expect(page.locator("#cards")).toContainText("S/ 13");
  const csv = (amount: number) => ({
    name: "control.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "mes,plan,pagos,bruto_centimos\n2025-01,family-month,1," + amount + "\n",
    ),
  });
  await page.locator("#control").setInputFiles(csv(1890));
  await expect(page.locator("#estadoControl")).toContainText("difieren");
  await expect(page.locator("#diferencias tbody tr")).toHaveCount(1);
  await page.locator("#control").setInputFiles(csv(1990));
  await expect(page.locator("#estadoControl")).toContainText("coinciden");
  await page.locator("#lista button").click();
  await expect(page.locator('#cierre option[value="demo"]')).toHaveJSProperty(
    "disabled",
    true,
  );
  await page.locator("#cancelar").click();
  await page.locator("#origenFiltro").fill("2025-02");
  await expect(page.locator("#lista tbody tr")).toHaveCount(0);
});
