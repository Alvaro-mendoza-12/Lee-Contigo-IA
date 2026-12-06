import { expect, test, type Locator } from "@playwright/test";

async function expectWholeWords(items: Locator) {
  const brokenWords = await items.evaluateAll((labels) => {
    const range = document.createRange();
    return labels.flatMap((label) => {
      const control = label.closest("a, button")!;
      const bounds = control.getBoundingClientRect();
      const text = label.firstChild!;
      return [...(text.textContent ?? "").matchAll(/\S+/g)].flatMap((word) => {
        range.setStart(text, word.index);
        range.setEnd(text, word.index + word[0].length);
        const fragments = [...range.getClientRects()];
        const contained = fragments.every(
          (fragment) =>
            fragment.left >= bounds.left - 1 &&
            fragment.right <= bounds.right + 1 &&
            fragment.left >= -1 &&
            fragment.right <= document.documentElement.clientWidth + 1,
        );
        return fragments.length === 1 && contained ? [] : [word[0]];
      });
    });
  });
  expect(brokenWords).toEqual([]);
}

for (const width of [320, 390, 768, 1024, 1440]) {
  test(`la biblioteca muestra palabras completas a ${width} px con letra normal y ampliada`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/biblioteca");
    const links = page.getByRole("group", { name: "¿Qué quieres hacer?" });
    const collections = page.getByRole("group", { name: "Elegir una colección" });

    for (const name of ["Cuentos", "Crear", "Acompañar"]) {
      await expect(links.getByRole("link", { name, exact: true })).toBeVisible();
    }
    await expect(links.getByRole("link", { name: /Herramientas/ })).toBeVisible();
    await expect(collections.getByRole("button")).toHaveCount(4);
    await page.evaluate(() => document.fonts.ready);

    await expectWholeWords(links.locator("strong, small"));
    await expectWholeWords(collections.locator("strong"));
    const originalFontSize = parseFloat(
      await links.locator("strong").first().evaluate((title) => getComputedStyle(title).fontSize),
    );

    await page.addStyleTag({ content: "html { font-size: 200%; }" });
    const enlargedFontSize = parseFloat(
      await links.locator("strong").first().evaluate((title) => getComputedStyle(title).fontSize),
    );
    expect(enlargedFontSize).toBeGreaterThan(originalFontSize);
    await expectWholeWords(links.locator("strong, small"));
    await expectWholeWords(collections.locator("strong"));
  });
}
