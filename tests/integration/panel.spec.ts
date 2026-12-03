import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { openAccount, operator } from "./helpers/comercial";

test("un colegio contrata plazas, invita a una docente y retira el acceso", async ({
  page,
  browser,
}) => {
  const suffix = randomUUID();
  const teacher = "docente-" + suffix + "@example.test";
  await openAccount(page, "compras-" + suffix + "@example.test");
  await page.getByLabel("Nombre del espacio").fill("Colegio " + suffix);
  await page.getByLabel("Tipo de espacio").selectOption("school");
  await page.getByRole("button", { name: "Crear espacio" }).click();
  await expect(page.getByText("Sin licencia vigente")).toBeVisible();
  await page.getByRole("button", { name: "Registrar pedido" }).click();
  await expect(page.getByText(/Pendiente de pago/)).toBeVisible();
  const id = await page.locator("li code").first().innerText();
  operator(
    "billing",
    "settle",
    JSON.stringify({
      orderId: id,
      reference: "TEST-" + suffix,
      amountMinor: 12000,
      currency: "PEN",
      operator: "qa-local",
    }),
  );
  await page.reload();
  await expect(page.getByText(/0 de 25 plazas ocupadas/)).toBeVisible();
  await page.getByLabel("Correo de la persona adulta").fill(teacher);
  await page.getByRole("button", { name: "Preparar invitación" }).click();
  const code = await page.getByRole("status").locator("code").innerText();
  const member = await browser.newPage({ baseURL: "http://127.0.0.1:3947" });
  try {
    await openAccount(member, teacher);
    await member.getByLabel("Código de espacio").fill(code);
    await member.getByRole("button", { name: "Aceptar invitación" }).click();
    await expect(
      member.getByRole("link", { name: "Abrir el aula de lectura" }),
    ).toBeVisible();
    await expect(
      member.getByRole("heading", { name: "Pedidos y renovación" }),
    ).toHaveCount(0);
    await page.reload();
    const row = page.getByRole("listitem").filter({ hasText: teacher });
    await row.getByText("Retirar acceso").click();
    await row.getByRole("button", { name: "Confirmar retirada" }).click();
    await member.reload();
    await expect(
      member.getByRole("link", { name: "Abrir el aula de lectura" }),
    ).toHaveCount(0);
  } finally {
    await member.close();
  }
});
