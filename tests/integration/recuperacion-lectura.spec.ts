import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { stages } from "../../lib/learning";
import { addReader, assignSample, getEntry, openReader } from "./helpers/aula";
import { grantPilot, openAccount } from "./helpers/comercial";

test("el lector vuelve a enviar su respuesta después de un corte breve", async ({
  page,
  browser,
  baseURL,
}) => {
  await openAccount(page, `corte-${randomUUID()}@example.invalid`);
  await page.getByLabel("Nombre del espacio").fill("Familia del ensayo de red");
  await page.getByLabel("Tipo de espacio").selectOption("family");
  await page.getByRole("button", { name: "Crear espacio" }).click();
  await grantPilot(page, 3);
  await page.getByRole("link", { name: "Abrir el aula de lectura" }).click();
  await addReader(page, "Luna del ensayo", "inicial");
  await assignSample(
    page,
    "inicial",
    "Luna del ensayo · " + stages.inicial.name,
  );
  const code = await getEntry(page, "Luna del ensayo");

  const childContext = await browser.newContext({ baseURL });
  try {
    const child = await childContext.newPage();
    await openReader(child, code, "Luna del ensayo", "inicial");
    const answer = child.getByRole("radio", { name: "Lupa", exact: true });
    const submit = child.getByRole("button", {
      name: "Comprobar mi respuesta",
    });
    await answer.check();
    let serviceAvailable = false;
    await child.route("**/aprender/vigencia", (route) =>
      serviceAvailable ? route.continue() : route.fulfill({ status: 503 }),
    );
    await childContext.setOffline(true);
    await expect(
      child.getByRole("heading", { name: "Se interrumpió la conexión" }),
    ).toBeVisible();
    await expect(answer).toHaveCount(0);
    const failedCheck = child.waitForResponse(
      (response) =>
        response.url().endsWith("/aprender/vigencia") &&
        response.status() === 503,
    );
    await childContext.setOffline(false);
    await failedCheck;
    serviceAvailable = true;
    await child.getByRole("button", { name: "Volver a comprobar" }).click();
    await expect(answer).toBeChecked();

    let interrupted = false;
    await child.route("**/aprender", (route) => {
      if (route.request().method() !== "POST" || interrupted)
        return route.continue();
      interrupted = true;
      return route.abort("failed");
    });

    await submit.click();
    await expect(
      child.getByText("Se cortó la conexión. Vuelve a probar."),
    ).toBeVisible({ timeout: 5000 });
    expect(interrupted).toBe(true);
    await expect(answer).toBeChecked();
    await submit.click();
    await expect(child.getByText("¡Lo descubriste!")).toBeVisible();

    await page.reload();
    await expect(
      page.getByText("Resolvió la pregunta al primer intento"),
    ).toBeVisible();
  } finally {
    await childContext.close();
  }
});
