import { expect, test as base } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "playwright/test";

/**
 * Shared setup of the Playwright component tests (`*.visual.tsx`). They assert
 * behaviour, never pixels: the Storybook Visual Diff job owns every pixel check.
 *
 * `test` fails any test whose page threw or logged a console error. A component
 * that throws while it renders leaves an empty page, and `pageerror` is the only
 * place that says why.
 */
export const test = base.extend<{ pageErrors: string[] }>({
  pageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => {
        errors.push(`pageerror: ${error.message}`);
      });
      page.on("console", (message) => {
        if (message.type() === "error") {
          errors.push(`console.error: ${message.text()}`);
        }
      });

      await use(errors);

      expect(errors, "the page threw or logged an error").toEqual([]);
    },
    { auto: true },
  ],
});

/** Elements that are content without any text: charts, icons, images, controls. */
const GRAPHIC_CONTENT =
  "svg, canvas, img, picture, video, iframe, input, textarea, select, [role]";

function isPage(target: Page | Locator): target is Page {
  return "goto" in target;
}

/**
 * Checks that a component shows up: visible, and holding text or a graphic
 * rather than an empty box. Pass the mounted component, or the `page` for
 * output that lands outside the mount root (a portal, a fixed layer); the page
 * counts as visible through what its body holds.
 *
 * The text is `innerText`, which skips scripts and hidden nodes. An SVG root
 * has no `innerText`, so it falls back to `textContent`.
 *
 * @param target - The mounted component or the page.
 */
export async function expectRendered(target: Page | Locator): Promise<void> {
  const root = isPage(target) ? target.locator("body") : target;
  const visible = isPage(target) ? root.locator("*:visible").first() : root;

  await expect(visible).toBeVisible();
  await expect
    .poll(
      () =>
        root.evaluate((element, graphic) => {
          const text =
            element instanceof HTMLElement
              ? element.innerText
              : (element.textContent ?? "");
          return (
            text.trim() !== "" ||
            element.matches(graphic) ||
            element.querySelector(graphic) !== null
          );
        }, GRAPHIC_CONTENT),
      { message: "the component rendered no text and no graphic" },
    )
    .toBe(true);
}
