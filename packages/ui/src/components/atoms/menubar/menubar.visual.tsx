import { expect, test } from "@playwright/experimental-ct-react";
import type { Page } from "@playwright/test";

import { Menubar } from "./menubar";
import { KeepOpenRadioMenubar } from "./menubar.visual.fixture";

test.describe("Menubar Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<Menubar />);
    await expect(page).toHaveScreenshot("menubar-default.png");
  });
});

/**
 * Collects page errors and console errors, so a test can require none.
 *
 * @param page - The page under test.
 * @returns The list, filled as problems happen.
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

// #1059 guard: in a root Menubar menu with `closeOnSelect={false}`, Enter or
// Space on the radio item that already holds the value clicks it once, as a
// pointer does. The value stays, and the menu stays open.
for (const press of ["Enter", "Space"] as const) {
  test(`${press} on the chosen asChild radio item in a root Menubar menu with closeOnSelect false clicks it once and stays open`, async ({
    mount,
    page,
  }) => {
    const problems = collectProblems(page);
    await mount(<KeepOpenRadioMenubar />);
    const trigger = page.getByRole("menuitem", { name: "View" });
    const menu = page.getByRole("menu");
    await trigger.focus();
    await page.keyboard.press("ArrowDown");
    const target = menu.getByRole("menuitemradio", { name: "Alpha" });
    await expect(target).toHaveAttribute("data-highlighted", "");
    await expect(target).toHaveAttribute("aria-checked", "true");
    await page.keyboard.press(press);
    await expect(page.getByRole("status")).toHaveText("click:Alpha");
    await expect(menu).toBeVisible();
    await expect(target).toHaveAttribute("aria-checked", "true");
    expect(problems).toStrictEqual([]);
  });
}
