import { createRequire } from "node:module";

import { expect, type Page, test } from "@playwright/test";

/**
 * The setup prompt on the Installation page (#724): it shows in every locale,
 * copies with the pointer and the keyboard at desktop and mobile widths, the
 * copied text carries the AGENTS.md note, the "copied" feedback is announced,
 * the box adds no axe violation, and the native variant has no box.
 */

const VIEWPORTS = [
  { height: 800, name: "desktop", width: 1280 },
  { height: 844, name: "mobile", width: 390 },
] as const;

const LOCALES = [
  {
    copied: "Copied",
    copy: "Copy prompt",
    heading: "Set up VLLNT UI with your coding agent",
    noteLine:
      "- Before you use a @vllnt/ui component, read `node_modules/@vllnt/ui/docs/llms.txt`",
    path: "/en/docs/installation",
    start: /^Set up @vllnt\/ui in this repository\./u,
  },
  {
    copied: "Copie",
    copy: "Copier le prompt",
    heading: "Installer VLLNT UI avec votre agent de code",
    noteLine:
      "- Avant d'utiliser un composant @vllnt/ui, lis `node_modules/@vllnt/ui/docs/llms.txt`",
    path: "/fr/docs/installation",
    start: /^Installe @vllnt\/ui dans ce dépôt\./u,
  },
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

async function readClipboard(page: Page): Promise<string> {
  return page.evaluate(() => navigator.clipboard.readText());
}

for (const viewport of VIEWPORTS) {
  test.describe(`setup prompt, ${viewport.name}`, () => {
    test.use({
      permissions: ["clipboard-read", "clipboard-write"],
      viewport: { height: viewport.height, width: viewport.width },
    });

    for (const target of LOCALES) {
      test(`${target.path} copies the setup prompt by pointer and keyboard`, async ({
        page,
      }) => {
        const errors = collectErrors(page);
        await page.goto(target.path);
        const box = page.getByTestId("setup-prompt");
        await expect(
          box.getByRole("heading", { name: target.heading }),
        ).toBeVisible();

        const button = box.getByRole("button", { name: target.copy });
        await button.click();
        await expect(box.getByRole("status")).toHaveText(target.copied);
        const text = await readClipboard(page);
        expect(text).toMatch(target.start);
        expect(text).toContain("## @vllnt/ui");
        expect(text).toContain(target.noteLine);
        expect(text).toContain("node_modules/@vllnt/ui/skills/vllnt-ui/");

        await page.evaluate(() => navigator.clipboard.writeText(""));
        await page.reload();
        const reloaded = page
          .getByTestId("setup-prompt")
          .getByRole("button", { name: target.copy });
        await reloaded.focus();
        await expect(reloaded).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(
          page.getByTestId("setup-prompt").getByRole("status"),
        ).toHaveText(target.copied);
        expect(await readClipboard(page)).toBe(text);

        const summary = page.getByTestId("setup-prompt").locator("summary");
        const summaryBox = await summary.boundingBox();
        expect(summaryBox?.height).toBeGreaterThanOrEqual(44);
        await summary.click();
        const shown = page.getByTestId("setup-prompt").locator("details p");
        await expect(shown).toBeVisible();
        expect(await shown.textContent()).toBe(text);
        expect(text).toContain("\n\n## @vllnt/ui\n\n");

        const right = await page
          .getByTestId("setup-prompt")
          .evaluate((element) => element.getBoundingClientRect().right);
        expect(right).toBeLessThanOrEqual(viewport.width);
        const scrollWidth = await page.evaluate(
          () => document.documentElement.scrollWidth,
        );
        expect(scrollWidth).toBeLessThanOrEqual(viewport.width);
        expect(errors).toEqual([]);
      });
    }
  });
}

test("the setup prompt box adds no axe violation", async ({ page }) => {
  for (const target of LOCALES) {
    await page.goto(target.path);
    const box = page.getByTestId("setup-prompt");
    await expect(box).toBeVisible();
    await page.addScriptTag({ path: axeScriptPath });

    const { violations } = await box.evaluate((element) =>
      (window as unknown as AxeWindow).axe.run(element, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag22aa"] },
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

test("the native installation page shows no setup prompt", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/en/docs/installation?platform=native");
  await expect(page.getByTestId("copy-prompts")).toBeVisible();
  await expect(page.getByTestId("setup-prompt")).toHaveCount(0);
  expect(errors).toEqual([]);
});

type CopyProbe = { __copyTried?: boolean };

test("a refused copy shows no copied state", async ({ page }) => {
  await page.addInitScript(() => {
    const flag = (): void => {
      (window as unknown as CopyProbe).__copyTried = true;
    };
    Object.defineProperty(navigator.clipboard, "writeText", {
      value: () => {
        flag();
        return Promise.reject(new DOMException("Denied", "NotAllowedError"));
      },
    });
    Object.defineProperty(document, "execCommand", {
      value: () => {
        flag();
        return false;
      },
    });
  });
  await page.goto("/en/docs/installation");
  const box = page.getByTestId("setup-prompt");
  await box.getByRole("button", { name: "Copy prompt" }).click();
  await page.waitForFunction(
    () => (window as unknown as CopyProbe).__copyTried === true,
  );
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          resolve();
        });
      }),
  );

  expect(await box.getByRole("status").textContent()).toBe("");
  expect(await box.getByRole("button", { name: "Copied" }).count()).toBe(0);
  await expect(box.getByRole("button", { name: "Copy prompt" })).toBeVisible();
});
