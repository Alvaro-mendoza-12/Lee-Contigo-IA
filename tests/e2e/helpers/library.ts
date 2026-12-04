import { expect, type Page } from "@playwright/test";
export async function selectCollection(page: Page, name: string) {
  const button = page
    .getByRole("group", { name: "Elegir una colección" })
    .getByRole("button", { name, exact: true });
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
}
export async function coverLinks(page: Page) {
  const links: string[] = [];
  for (const name of ["Amigos", "Naturaleza", "Aventuras"]) {
    await selectCollection(page, name);
    links.push(
      ...(await page
        .locator(".story-card-direct[href^='/leer/']")
        .evaluateAll((cards) => cards.map((c) => c.getAttribute("href")!))),
    );
  }
  return links;
}
