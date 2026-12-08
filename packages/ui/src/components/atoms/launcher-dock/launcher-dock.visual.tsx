import { expect } from "@playwright/experimental-ct-react";
import { test } from "../../../../playwright/ct";
import type { Page } from "playwright/test";

import {
  LauncherDockPage,
  LauncherDockPalette,
} from "./launcher-dock.visual.fixture";

/**
 * Collects page errors and console errors, so a test can assert there were none.
 *
 * @param page - The page under test.
 * @returns The list the listeners fill.
 */
function collectProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") {
      problems.push(message.text());
    }
  });
  return problems;
}

/**
 * Reads an element's box once its transitions have settled.
 *
 * @param page - The page under test.
 * @param selector - CSS selector of the element.
 * @returns The element's bounding box.
 */
async function settledBox(page: Page, selector: string) {
  const element = page.locator(selector);
  await expect
    .poll(() => element.evaluate((node) => node.getAnimations().length))
    .toBe(0);
  const box = await element.boundingBox();
  if (!box) throw new Error(`${selector} has no box`);
  return box;
}

const BAR = '[data-slot="launcher-dock"] > div';

test.describe("LauncherDock at 390 px", () => {
  test.use({ viewport: { height: 844, width: 390 } });

  test("centres at the bottom, clears the safe area, keeps a 44 px target", async ({
    mount,
    page,
  }) => {
    const problems = collectProblems(page);
    await mount(<LauncherDockPage />);
    const bar = await settledBox(page, BAR);
    expect(bar.x).toBe(16);
    expect(bar.width).toBe(358);
    expect(bar.y + bar.height).toBe(844 - 12);
    const button = page.getByRole("button", { name: "Search…" });
    expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await expect(button).toHaveAttribute("aria-keyshortcuts", "Control+K");
    await expect(button.locator("kbd")).toHaveText("Ctrl K");
    const dock = page.locator('[data-slot="launcher-dock"]');
    expect(
      await dock.evaluate((node) => getComputedStyle(node).paddingBottom),
    ).toBe("12px");
    expect(await dock.getAttribute("class")).toContain(
      "env(safe-area-inset-bottom,0px)",
    );
    expect(problems).toEqual([]);
  });

  test("the spacer keeps the end of the page above the dock", async ({
    mount,
    page,
  }) => {
    await mount(<LauncherDockPage hideOnScroll={false} />);
    await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            window.scrollY + window.innerHeight >=
            document.documentElement.scrollHeight,
        ),
      )
      .toBe(true);
    const bar = await settledBox(page, BAR);
    const last = await page.getByTestId("last").boundingBox();
    expect((last?.y ?? 0) + (last?.height ?? 0)).toBeLessThanOrEqual(bar.y);
    const spacer = await page
      .locator('[data-slot="launcher-dock-spacer"]')
      .boundingBox();
    expect(spacer?.height).toBe(80);
  });

  test("hides on scroll down, shows on scroll up, never takes focus while hidden", async ({
    mount,
    page,
  }) => {
    const problems = collectProblems(page);
    await mount(<LauncherDockPage />);
    const dock = page.locator('[data-slot="launcher-dock"]');
    await page.mouse.wheel(0, 600);
    await expect(dock).toHaveAttribute("data-hidden", "");
    await expect(dock).toHaveAttribute("inert", "");
    await expect
      .poll(async () => (await page.locator(BAR).boundingBox())?.y)
      .toBeGreaterThanOrEqual(844 - 12);
    await page.getByRole("textbox", { name: "Name" }).focus();
    await page.keyboard.press("Tab");
    expect(
      await page.evaluate(
        () =>
          document.activeElement?.closest('[data-slot="launcher-dock"]') ??
          null,
      ),
    ).toBeNull();

    await page.mouse.wheel(0, -200);
    await expect(dock).not.toHaveAttribute("data-hidden");
    await expect(dock).not.toHaveAttribute("inert");
    await expect
      .poll(async () => {
        const box = await page.locator(BAR).boundingBox();
        return (box?.y ?? 0) + (box?.height ?? 0);
      })
      .toBe(844 - 12);
    expect(problems).toEqual([]);
  });

  test("hides while a text field has focus, and after it is removed shows again", async ({
    mount,
    page,
  }) => {
    await mount(<LauncherDockPage />);
    const dock = page.locator('[data-slot="launcher-dock"]');
    const field = page.getByRole("textbox", { name: "Name" });
    await field.focus();
    await expect(dock).toHaveCSS("visibility", "hidden");
    await page.keyboard.press("Tab");
    expect(
      await page.evaluate(
        () =>
          document.activeElement?.closest('[data-slot="launcher-dock"]') ??
          null,
      ),
    ).toBeNull();
    await field.focus();
    await field.blur();
    await expect(dock).toHaveCSS("visibility", "visible");
    await field.focus();
    await expect(dock).toHaveCSS("visibility", "hidden");
    await field.evaluate((node) => {
      node.remove();
    });
    await expect(dock).toHaveCSS("visibility", "visible");
  });

  test("opens the palette, stays shown, and gets focus back on Escape", async ({
    mount,
    page,
  }) => {
    const problems = collectProblems(page);
    await mount(<LauncherDockPalette />);
    const dock = page.locator('[data-slot="launcher-dock"]');
    const button = page.getByRole("button", { name: "Search…" });
    await button.click();
    await expect(page.getByPlaceholder("Find")).toBeFocused();
    await expect(dock).toHaveCSS("visibility", "visible");
    await expect(dock).not.toHaveAttribute("inert");
    await page.keyboard.press("Escape");
    await expect(page.getByPlaceholder("Find")).toHaveCount(0);
    await expect(button).toBeFocused();
    await expect(dock).toHaveCSS("visibility", "visible");
    await expect(dock).not.toHaveAttribute("data-hidden");
    expect(problems).toEqual([]);
  });

  test("a mouse-focused button does not stop scroll hiding; keyboard focus does", async ({
    mount,
    page,
  }) => {
    await mount(<LauncherDockPage />);
    const dock = page.locator('[data-slot="launcher-dock"]');
    const button = page.getByRole("button", { name: "Search…" });
    await button.click();
    await expect(button).toBeFocused();
    expect(
      await button.evaluate((node) => node.matches(":focus-visible")),
    ).toBe(false);
    await page.mouse.wheel(0, 600);
    await expect(dock).toHaveAttribute("data-hidden", "");

    await page.mouse.wheel(0, -600);
    await expect(dock).not.toHaveAttribute("data-hidden");
    await page.evaluate(() => {
      window.scrollTo(0, 0);
    });
    await page.keyboard.press("Shift");
    await button.focus();
    expect(
      await button.evaluate((node) => node.matches(":focus-visible")),
    ).toBe(true);
    await page.mouse.wheel(0, 600);
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(100);
    await expect(dock).not.toHaveAttribute("data-hidden");
  });

  test("shows below-desktop placement on a phone", async ({ mount, page }) => {
    await mount(<LauncherDockPage placement="below-desktop" />);
    await expect(page.getByRole("button", { name: "Search…" })).toBeVisible();
    await expect(page.locator('[data-slot="launcher-dock-spacer"]')).toHaveCSS(
      "display",
      "block",
    );
  });

  test("drops the slide under reduced motion", async ({ mount, page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await mount(<LauncherDockPage />);
    const duration = await page
      .locator('[data-slot="launcher-dock"]')
      .evaluate((node) =>
        Number.parseFloat(getComputedStyle(node).transitionDuration),
      );
    expect(duration).toBeLessThan(0.01);
  });
});

test.describe("LauncherDock at 1280 px", () => {
  test.use({ viewport: { height: 800, width: 1280 } });

  test("centres a 448 px bar", async ({ mount, page }) => {
    const problems = collectProblems(page);
    await mount(<LauncherDockPage />);
    const bar = await settledBox(page, BAR);
    expect(bar.width).toBe(448);
    expect(bar.x).toBe((1280 - 448) / 2);
    expect(bar.y + bar.height).toBe(800 - 12);
    expect(problems).toEqual([]);
  });

  test("hides the dock and its spacer with placement below-desktop", async ({
    mount,
    page,
  }) => {
    await mount(<LauncherDockPage placement="below-desktop" />);
    await expect(page.getByRole("button", { name: "Search…" })).toBeHidden();
    await expect(page.locator('[data-slot="launcher-dock"]')).toHaveCSS(
      "display",
      "none",
    );
    await expect(page.locator('[data-slot="launcher-dock-spacer"]')).toHaveCSS(
      "display",
      "none",
    );
  });
});
