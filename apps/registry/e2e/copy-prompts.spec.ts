import { createRequire } from "node:module";

import { expect, type Locator, type Page, test } from "@playwright/test";

/**
 * The copy-prompt box on component and docs pages (#725): it shows in every
 * locale, the prompts copy with the pointer and the keyboard at desktop and
 * mobile widths in both color schemes, the "copied" feedback is announced,
 * and the box adds no axe violation.
 */

const VIEWPORTS = [
  { height: 800, name: "desktop", width: 1280 },
  { height: 844, name: "mobile", width: 390 },
] as const;

const SCHEMES = ["light", "dark"] as const;

const PAGES = [
  { path: "/en/components/button", twin: "/components/button" },
  { path: "/en/docs/cli", twin: "/docs/cli" },
] as const;

type AxeWindow = {
  axe: {
    run: (
      context: Element,
      options: object,
    ) => Promise<{
      violations: { id: string; nodes: { target: unknown }[] }[];
    }>;
  };
};

const axeScriptPath = createRequire(import.meta.url).resolve(
  "axe-core/axe.min.js",
);

/** Console errors and uncaught page errors seen while the test runs. */
function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => {
    errors.push(error.message);
  });
  return errors;
}

function promptRow(box: Locator, id: "explain" | "repo"): Locator {
  return box.locator(`[data-prompt="${id}"]`);
}

async function readClipboard(page: Page): Promise<string> {
  return page.evaluate(() => navigator.clipboard.readText());
}

for (const viewport of VIEWPORTS) {
  for (const colorScheme of SCHEMES) {
    test.describe(`copy prompts, ${viewport.name}, ${colorScheme}`, () => {
      test.use({
        colorScheme,
        permissions: ["clipboard-read", "clipboard-write"],
        viewport: { height: viewport.height, width: viewport.width },
      });

      for (const target of PAGES) {
        test(`${target.path} copies both prompts by pointer and keyboard`, async ({
          page,
        }) => {
          const errors = collectErrors(page);
          await page.goto(target.path);
          const box = page.getByTestId("copy-prompts");
          await expect(
            box.getByRole("heading", {
              name: "Ask your agent about this page",
            }),
          ).toBeVisible();

          const explain = promptRow(box, "explain");
          const explainButton = explain.getByRole("button", {
            name: "Copy prompt",
          });
          await explainButton.scrollIntoViewIfNeeded();
          await explainButton.click();
          await expect(
            explain.getByRole("button", { name: "Copied" }),
          ).toBeVisible();
          await expect(explain.getByRole("status")).toHaveText("Copied");
          const explainText = await readClipboard(page);
          expect(explainText).toContain(target.twin);
          expect(explainText).toContain("Accept: text/markdown");

          const repo = promptRow(box, "repo");
          const repoButton = repo.getByRole("button", { name: "Copy prompt" });
          await repoButton.focus();
          await expect(repoButton).toBeFocused();
          await page.keyboard.press("Enter");
          await expect(repo.getByRole("status")).toHaveText("Copied");
          const repoText = await readClipboard(page);
          expect(repoText).toContain(target.twin);
          expect(repoText).toContain("Do not edit any files.");

          await repo.getByText("Show prompt").click();
          await expect(repo.locator("details p")).toHaveText(repoText);

          const boxWidth = await box.evaluate(
            (element) => element.getBoundingClientRect().right,
          );
          expect(boxWidth).toBeLessThanOrEqual(viewport.width);
          expect(errors).toEqual([]);
        });
      }

      test("the box adds no axe violation", async ({ page }) => {
        for (const target of PAGES) {
          await page.goto(target.path);
          const box = page.getByTestId("copy-prompts");
          await expect(box).toBeVisible();
          await page.addScriptTag({ path: axeScriptPath });

          const { violations } = await box.evaluate((element) =>
            (window as unknown as AxeWindow).axe.run(element, {
              runOnly: {
                type: "tag",
                values: ["wcag2a", "wcag2aa", "wcag22aa"],
              },
            }),
          );

          expect(
            violations.map(({ id, nodes }) => ({
              id,
              path: target.path,
              targets: nodes.map((node) => node.target),
            })),
          ).toEqual([]);
        }
      });
    });
  }
}

test.describe("copy prompts in French", () => {
  test.use({ permissions: ["clipboard-read", "clipboard-write"] });

  for (const path of ["/fr/components/button", "/fr/docs/cli"] as const) {
    test(`${path} shows and copies the French prompts`, async ({ page }) => {
      const errors = collectErrors(page);
      await page.goto(path);
      const box = page.getByTestId("copy-prompts");
      await expect(
        box.getByRole("heading", {
          name: "Demandez a votre agent a propos de cette page",
        }),
      ).toBeVisible();

      const repo = promptRow(box, "repo");
      await repo.getByRole("button", { name: "Copier le prompt" }).click();
      await expect(repo.getByRole("status")).toHaveText("Copie");
      const text = await readClipboard(page);
      expect(text).toContain(path);
      expect(text).toContain("Ne modifie aucun fichier.");
      expect(errors).toEqual([]);
    });
  }
});

test("a refused copy shows no copied state", async ({ page }) => {
  await page.addInitScript(() => {
    if (!("clipboard" in navigator)) return;
    Object.defineProperty(navigator.clipboard, "writeText", {
      value: () =>
        Promise.reject(new DOMException("Denied", "NotAllowedError")),
    });
    Object.defineProperty(document, "execCommand", { value: () => false });
  });
  await page.goto("/en/docs/cli");
  const explain = promptRow(page.getByTestId("copy-prompts"), "explain");
  const button = explain.getByRole("button", { name: "Copy prompt" });

  await button.click();
  await expect(button).toBeVisible();
  await expect(explain.getByRole("status")).toHaveText("");
  await expect(explain.getByRole("button", { name: "Copied" })).toHaveCount(0);
});
