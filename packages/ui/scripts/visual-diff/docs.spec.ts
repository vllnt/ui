import { expect, type Locator, test } from "playwright/test";

const docsLevels = '[id="story--core-heading--levels"]';

async function typography(headings: Locator) {
  await expect(headings).toHaveCount(6);
  return headings.evaluateAll((elements) =>
    elements.map((element) => {
      const { fontFamily, fontSize, fontWeight, lineHeight } = getComputedStyle(element);
      return { fontFamily, fontSize, fontWeight, lineHeight };
    }),
  );
}

for (const theme of ["light", "dark"] as const) {
  test.describe(theme, () => {
    test.use({ colorScheme: theme });
    const docsUrl = `/iframe.html?id=core-heading--docs&viewMode=docs&globals=theme:${theme}`;

    for (const viewport of [
      { width: 390, height: 844 },
      { width: 1280, height: 800 },
    ]) {
      test(`Heading levels match Canvas at ${viewport.width}px`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.goto(
          `/iframe.html?id=core-heading--levels&viewMode=story&globals=theme:${theme}`,
        );
        const canvas = await typography(page.locator("#storybook-root").getByRole("heading"));

        await page.goto(docsUrl);
        const docs = await typography(page.locator(docsLevels).getByRole("heading"));
        expect(docs).toEqual(canvas);
      });
    }

    for (const width of [375, 390]) {
      test(`Heading Docs fits at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 844 });
        await page.goto(docsUrl);
        const controls = page.locator(".docblock-argstable");
        await expect(controls).toBeVisible();
        await expect(page.locator(docsLevels).getByRole("heading")).toHaveCount(6);
        await page.evaluate(() => document.fonts.ready.then(() => undefined));

        const { clientWidth, scrollWidth } = await page.evaluate(() => {
          const root = document.scrollingElement!;
          return { clientWidth: root.clientWidth, scrollWidth: root.scrollWidth };
        });
        expect(scrollWidth).toBeLessThanOrEqual(clientWidth);

        const controlsScroll = await controls.evaluate((table) => {
          const container = table.parentElement!;
          container.scrollLeft = container.scrollWidth;
          return getComputedStyle(container).overflowX === "auto" && container.scrollLeft > 0;
        });
        expect(controlsScroll).toBe(true);
      });
    }
  });
}
