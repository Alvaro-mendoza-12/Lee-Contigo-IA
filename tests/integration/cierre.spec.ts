import { expect, test } from "@playwright/test";
import { version } from "../../package.json";

test("el informe de entrega es público y las descargas personales requieren una cuenta", async ({
  page,
}) => {
  await page.goto("/recorrido");
  await expect(
    page.getByRole("link", {
      name: "Descargar el informe de cierre de la beta",
    }),
  ).toHaveAttribute("href", "/cierre");
  const report = await page.request.get("/cierre");
  expect(report.ok()).toBe(true);
  expect(report.headers()["content-disposition"]).toContain("attachment");
  const contents = await report.text();
  expect(contents).toContain("INFORME FINAL DE CIERRE DEL PROYECTO LEECONTIGO");
  expect(contents).toContain(
    "https://github.com/Alvaro-mendoza-12/Lee-Contigo-IA/blob/",
  );
  const release = await (await page.request.get("/api/version")).json();
  expect(release.version).toBe(version);
  expect(contents).toContain("Entrada y experiencia lectora de LeeContigo");
  if (release.commit) expect(contents).toContain(release.commit);
  for (const route of ["/aula/expediente", "/cuenta/datos"]) {
    const privateData = await page.request.get(route);
    expect(privateData.status()).toBe(401);
    expect(privateData.headers()["cache-control"]).toContain("no-store");
  }
});
