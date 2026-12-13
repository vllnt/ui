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

async function expectScrollableTable(container: Locator, name: string) {
  const { clientWidth, scrollWidth, scrollLeft, overflowX } = await container.evaluate((element) => {
    element.scrollLeft = element.scrollWidth;
    return {
      clientWidth: element.clientWidth,
      scrollWidth: element.scrollWidth,
      scrollLeft: element.scrollLeft,
      overflowX: getComputedStyle(element).overflowX,
    };
  });
  expect.soft(overflowX, `${name} has its own scroll container`).toBe("auto");
  expect.soft(scrollWidth, `${name} content is wider than its container`).toBeGreaterThan(clientWidth);
  expect.soft(scrollLeft, `${name} scrolls horizontally`).toBeGreaterThan(0);
}

async function expectUnbrokenTableTokens(cells: Locator) {
  const wrapped = await cells.evaluateAll((elements) => {
    const wrappedTokens = [];
    const range = document.createRange();
    for (const cell of elements) {
      const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const code = node.parentElement?.closest("code");
        if (code?.closest("pre")) continue;

        // Treat inline code text as one token, including spaces. Prose can wrap between words.
        const pattern = code ? /\S(?:[\s\S]*\S)?/g : /\S+/g;
        for (const match of (node.textContent ?? "").matchAll(pattern)) {
          const [text] = match;
          const start = match.index;
          range.setStart(node, start);
          range.setEnd(node, start + text.length);
          const lines = range.getClientRects().length;
          if (lines > 1) {
            wrappedTokens.push({ row: cell.parentElement?.firstElementChild?.textContent?.trim(), text, lines });
          }
        }
      }
    }
    return wrappedTokens;
  });
  expect.soft(wrapped, "Table words and inline code render without splitting tokens").toEqual([]);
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
      test(`Heading Docs fits and its tables scroll at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 844 });
        await page.goto(docsUrl);
        const controls = page.locator(".docblock-argstable");
        const apiTable = page.getByRole("table").filter({
          has: page.getByRole("columnheader", { name: "Required", exact: true }),
        });
        await expect(controls).toBeVisible();
        await expect(apiTable).toBeVisible();
        await expect(page.locator(docsLevels).getByRole("heading")).toHaveCount(6);
        await page.evaluate(() => document.fonts.ready.then(() => undefined));

        const { clientWidth, scrollWidth } = await page.evaluate(() => {
          const root = document.scrollingElement!;
          return { clientWidth: root.clientWidth, scrollWidth: root.scrollWidth };
        });
        expect(scrollWidth).toBeLessThanOrEqual(clientWidth);

        await expectScrollableTable(controls.locator(".."), "Controls");
        await expectScrollableTable(apiTable, "Markdown API table");
        await expectUnbrokenTableTokens(page.getByRole("table").locator("th, td"));
      });
    }
  });
}
