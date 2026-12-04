import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { openAccount, grantPilot, operator } from "./helpers/comercial";
import {
  addReader,
  assignSample,
  getEntry,
  openReader,
  answer,
} from "./helpers/aula";
import { samples } from "../../lib/learning";

test("un colegio recibe plazas de piloto, invita a una docente y retira el acceso", async ({
  page,
  browser,
  baseURL,
}) => {
  const suffix = randomUUID();
  const teacher = "docente-" + suffix + "@example.test";
  await openAccount(page, "compras-" + suffix + "@example.test");
  await page.getByLabel("Nombre del espacio").fill("Colegio " + suffix);
  await page.getByLabel("Tipo de espacio").selectOption("school");
  await page.getByRole("button", { name: "Crear espacio" }).click();
  await expect(page.getByText("Sin licencia vigente")).toBeVisible();
  const payment = page.getByRole("region", { name: "Muestra de pago" });
  await expect(
    payment.getByText("Colegio por aula", { exact: true }),
  ).toBeVisible();
  await expect(payment.getByRole("combobox")).toHaveCount(0);
  await payment.getByLabel("Bloques de 25 lectores").fill("2");
  await expect(payment).toContainText(/240[.,]00/);
  await expect(payment).toContainText("50 plazas");
  await expect(
    payment.getByRole("button", { name: "Pagar · solo demostración" }),
  ).toBeDisabled();
  const pilot = await grantPilot(page, 25);
  await expect(page.getByText("Licencia de piloto gratuita")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Solicitar continuidad del acceso" }),
  ).toHaveCount(0);
  await expect(page.getByText(/0 de 25 plazas ocupadas/)).toBeVisible();
  await page.getByLabel("Correo de la persona adulta").fill(teacher);
  await page.getByRole("button", { name: "Preparar invitación" }).click();
  const manualInvite = page
    .getByRole("status")
    .filter({ hasText: "Invitación lista para entregar" });
  const code = await manualInvite.locator("code").innerText();
  const team = page.locator("#equipo");
  const pending = team.getByRole("listitem").filter({ hasText: teacher });
  await expect(pending).toContainText("Vence el");
  await expect(pending).not.toContainText(code);
  await expect(page.locator("#actividad")).toContainText(
    "Invitación preparada",
  );
  const member = await browser.newPage({ baseURL });
  try {
    await openAccount(member, teacher);
    await member.getByLabel("Código de espacio").fill(code);
    await member.getByRole("button", { name: "Aceptar invitación" }).click();
    await expect(member).toHaveURL(/\/aula\?espacio=/);
    await expect(
      member.getByRole("heading", { name: "Muestra de pago" }),
    ).toHaveCount(0);
    const panel = page.url();
    await member.getByText("Crear grupo o curso", { exact: true }).click();
    await member
      .getByLabel("Nombre del grupo", { exact: true })
      .fill("Colibrí");
    await member.getByLabel("Curso", { exact: true }).fill("Lectura");
    await member.getByRole("button", { name: "Guardar grupo" }).click();
    await expect(member.getByText("Editar grupo Colibrí")).toBeVisible();
    await addReader(member, "Pino", "fluidez");
    await assignSample(member, "fluidez", "Grupo completo · Colibrí");
    const learnerCode = await getEntry(member, "Pino"),
      profileUrl = member.url();
    const student = await browser.newPage({ baseURL });
    try {
      await openReader(student, learnerCode, "Pino", "fluidez");
      await answer(student, samples.fluidez.choices[samples.fluidez.correct]);
      await expect(
        student.getByText("1 de 1 lectura terminada."),
      ).toBeVisible();
      await page.goto(profileUrl);
      await expect(
        page.getByText("Resolvió la pregunta al primer intento", {
          exact: true,
        }),
      ).toBeVisible();
      await page.getByText("Editar grupo Colibrí").click();
      await page.getByLabel("Persona a cargo del grupo").selectOption("");
      await page
        .getByRole("button", { name: "Guardar cambios del grupo" })
        .click();
      await expect(
        page.getByText("Cambio guardado.", { exact: true }),
      ).toBeVisible();
      await member
        .getByRole("button", { name: "Actualizar avance y permisos" })
        .click();
      await expect(
        member.getByRole("heading", { name: "Progreso de Pino" }),
      ).toHaveCount(0);
      await student.reload();
      await expect(student.getByLabel("Código de estudiante")).toBeVisible();
    } finally {
      await student.close();
    }
    await page.goto(panel);
    await expect(page.getByText(/1 de 25 plazas ocupadas/)).toBeVisible();
    await expect(page.locator("#actividad")).toContainText("Acceso aceptado");
    await expect(
      team.getByText("El equipo está al día. No hay invitaciones pendientes."),
    ).toBeVisible();
    const search = team.getByRole("searchbox", {
      name: "Buscar en el equipo por correo",
    });
    await search.fill("inventado@example.test");
    await expect(
      team.getByText("No encontramos personas con ese correo."),
    ).toBeVisible();
    await search.fill(teacher.toUpperCase());
    const row = team.getByRole("listitem").filter({ hasText: teacher });
    await expect(row).toBeVisible();
    await row.getByText("Retirar acceso").click();
    await row.getByRole("button", { name: "Confirmar retirada" }).click();
    await expect(team.getByText("Titular", { exact: true })).toBeVisible();
    await expect(
      team.getByText("No encontramos personas con ese correo."),
    ).toHaveCount(0);
    await member.goto("/panel");
    await expect(
      member.getByRole("link", { name: "Abrir el aula de lectura" }),
    ).toHaveCount(0);
    await page.goto(profileUrl);
    await expect(
      page.getByText("Resolvió la pregunta al primer intento", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: samples.fluidez.title }),
    ).toBeVisible();
    operator(
      "billing",
      "revoke-pilot",
      JSON.stringify({ ...pilot, operator: "qa-local" }),
    );
    await page.goto(panel);
    await expect(page.getByText(/La vigencia terminó el/)).toBeVisible();
    const continuity = page.getByRole("link", {
      name: "Solicitar continuidad del acceso",
    });
    const draft = new URL((await continuity.getAttribute("href"))!);
    expect(draft.protocol).toBe("mailto:");
    expect(draft.searchParams.get("body")).toContain(pilot.workspaceId);
    expect(draft.searchParams.get("body")).not.toContain("Pino");
    await page
      .getByRole("link", { name: "Consultar el avance guardado" })
      .click();
    await expect(
      page.getByText(
        /El piloto está inactivo. Puedes consultar el avance guardado/,
      ),
    ).toBeVisible();
    await expect(page.getByText("Pino", { exact: true }).first()).toBeVisible();
  } finally {
    await member.close();
  }
});
