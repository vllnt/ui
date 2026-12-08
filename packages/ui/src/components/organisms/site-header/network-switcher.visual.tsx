import { expect } from "@playwright/experimental-ct-react";
import { test } from "../../../../playwright/ct";
import type { Page } from "playwright/test";

import { NetworkSwitcherPreview } from "./network-switcher.visual.fixture";

// Real-browser check of the switcher's `fullScreenBelow`, `search`, `header`
// and `footer`: the sheet's geometry, targets, focus and scroll lock at a phone
// width, and the unchanged panel at a desktop width. No screenshots, so no
// baselines.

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
    if (message.type() === "error") problems.push(message.text());
  });
  return problems;
}

async function bodyScrollLocked(page: Page): Promise<boolean> {
  return page.evaluate(
    () => getComputedStyle(document.body).overflow === "hidden",
  );
}

test.describe("NetworkSwitcher fullScreenBelow={768} at 390 px", () => {
  test.use({
    contextOptions: { reducedMotion: "reduce" },
    viewport: { height: 844, width: 390 },
  });

  test("opens a full-screen modal sheet with 44 px targets", async ({
    mount,
    page,
  }) => {
    const problems = collectProblems(page);
    await mount(<NetworkSwitcherPreview />);
    const trigger = page.getByRole("button", { name: /Acme network/ });
    await trigger.click();

    const dialog = page.getByRole("dialog", { name: "Acme network" });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(await dialog.boundingBox()).toEqual({
      height: 844,
      width: 390,
      x: 0,
      y: 0,
    });
    expect(
      await dialog.evaluate((element) => element.getAnimations().length),
    ).toBe(0);

    const close = page.getByRole("button", { name: "Close sites" });
    await expect(close).toBeFocused();
    const closeBox = await close.boundingBox();
    expect(closeBox?.width).toBeGreaterThanOrEqual(44);
    expect(closeBox?.height).toBeGreaterThanOrEqual(44);
    expect((closeBox?.x ?? 0) + (closeBox?.width ?? 0)).toBeLessThanOrEqual(
      390,
    );

    const search = page.getByRole("searchbox", { name: "Search sites" });
    expect((await search.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    const rows = page.locator('[data-shell-slot="switcher"]');
    const heights = await rows.evaluateAll((elements) =>
      elements.map((element) => element.getBoundingClientRect().height),
    );
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);

    expect(await bodyScrollLocked(page)).toBe(true);
    // The sheet scrolls on its own; the Close bar stays at the top.
    await dialog.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });
    await expect(close).toBeInViewport();

    expect(problems).toEqual([]);
  });

  test("keeps focus inside, filters, and hands focus back on Escape", async ({
    mount,
    page,
  }) => {
    const problems = collectProblems(page);
    await mount(<NetworkSwitcherPreview />);
    const trigger = page.getByRole("button", { name: /Acme network/ });
    await page.keyboard.press("Tab");
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveCSS("box-shadow", /4px/);
    await page.keyboard.press("Enter");
    const close = page.getByRole("button", { name: "Close sites" });
    await expect(close).toBeFocused();
    await expect(close).toHaveCSS("box-shadow", /4px/);

    // Close, the header has no stop, then the search field.
    await page.keyboard.press("Tab");
    const search = page.getByRole("searchbox");
    await expect(search).toBeFocused();
    await expect(search).toHaveCSS("box-shadow", /4px/);
    await page.keyboard.type("CAFE");
    await expect(page.getByRole("link", { name: "Café" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Site 1" })).toHaveCount(0);
    await page.keyboard.press("ArrowDown");
    const row = page.getByRole("link", { name: "Café" });
    await expect(row).toBeFocused();
    await expect(row).toHaveCSS("box-shadow", /4px/);

    await page.getByRole("searchbox").fill("zzz");
    await expect(page.getByRole("status")).toHaveText("No site matches “zzz”");
    // The first Escape in the filled field clears it and keeps the sheet.
    await page.keyboard.press("Escape");
    await expect(page.getByRole("searchbox")).toHaveValue("");
    await expect(page.getByRole("searchbox")).toBeFocused();
    await expect(page.getByRole("link", { name: "Café" })).toBeVisible();

    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Shift+Tab");
    for (let step = 0; step < 4; step += 1) {
      await page.keyboard.press("Tab");
      expect(
        await page.evaluate(
          () => document.activeElement?.closest("[role=dialog]") !== null,
        ),
      ).toBe(true);
    }

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(trigger).toBeFocused();
    expect(await bodyScrollLocked(page)).toBe(false);
    expect(problems).toEqual([]);
  });

  test("keeps reverse-tabbed row rings below the sticky Close bar", async ({
    mount,
    page,
  }) => {
    await mount(<NetworkSwitcherPreview />);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");

    const dialog = page.getByRole("dialog", { name: "Acme network" });
    const bar = dialog.locator("[data-network-sheet-bar]");
    const rows = dialog.locator('[data-shell-slot="switcher"]');
    await rows.last().focus();
    const scrollTop = await dialog.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
      return element.scrollTop;
    });
    expect(scrollTop).toBeGreaterThan(0);

    const barBottom = await bar.evaluate(
      (element) => element.getBoundingClientRect().bottom,
    );
    for (let index = (await rows.count()) - 2; index >= 0; index -= 1) {
      const row = rows.nth(index);
      await page.keyboard.press("Shift+Tab");
      await expect(row).toBeFocused();
      const rowTop = await row.evaluate(
        (element) => element.getBoundingClientRect().top,
      );
      // The 2 px ring and its 2 px offset extend above the row.
      expect(rowTop - 4, await row.innerText()).toBeGreaterThanOrEqual(
        barBottom,
      );
    }
  });

  test("Close hands focus back to the title and frees the scroll", async ({
    mount,
    page,
  }) => {
    await mount(<NetworkSwitcherPreview />);
    const trigger = page.getByRole("button", { name: /Acme network/ });
    await trigger.click();
    await page.getByRole("button", { name: "Close sites" }).click();
    await expect(page.locator("#site-network")).toBeHidden();
    await expect(trigger).toBeFocused();
    expect(await bodyScrollLocked(page)).toBe(false);
  });
});

test.describe("NetworkSwitcher footer opening a CommandDialog at 390 px", () => {
  test.use({ viewport: { height: 844, width: 390 } });

  test("hands focus to the palette and closes the sheet", async ({
    mount,
    page,
  }) => {
    const problems = collectProblems(page);
    await mount(<NetworkSwitcherPreview />);
    await page.getByRole("button", { name: /Acme network/ }).click();
    await page.getByRole("button", { name: "Search everything" }).click();

    await expect(page.getByPlaceholder("Search everything")).toBeFocused();
    await expect(page.locator("#site-network")).toBeHidden();
    await page.keyboard.press("Tab");
    expect(
      await page.evaluate(
        () =>
          document.activeElement?.closest("[role=dialog]")?.id !==
          "site-network",
      ),
    ).toBe(true);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(await bodyScrollLocked(page)).toBe(false);
    expect(problems).toEqual([]);
  });
});

// The open sheet leaves the header's layer as a CommandDialog does (the top
// layer here), so an ancestor with a backdrop filter (or a transform or a
// filter) no longer becomes its containing block.
test.describe("NetworkSwitcher sheet under a backdrop-filter ancestor at 390 px", () => {
  test.use({ viewport: { height: 844, width: 390 } });

  test("still covers the viewport and keeps focus inside", async ({
    mount,
    page,
  }) => {
    const problems = collectProblems(page);
    await mount(
      <NetworkSwitcherPreview
        headerWrapperStyle={{ backdropFilter: "blur(8px)" }}
      />,
    );
    const trigger = page.getByRole("button", { name: /Acme network/ });
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Acme network" });
    await expect(dialog).toBeVisible();
    const wrapper = await page.getByTestId("header-wrapper").boundingBox();
    expect(wrapper?.height).toBeLessThan(100);
    expect(await dialog.boundingBox()).toEqual({
      height: 844,
      width: 390,
      x: 0,
      y: 0,
    });
    // Nothing of the page paints over the sheet, below the header's box too.
    expect(
      await dialog.evaluate((element) =>
        element.contains(document.elementFromPoint(195, 600)),
      ),
    ).toBe(true);

    await expect(
      page.getByRole("button", { name: "Close sites" }),
    ).toBeFocused();
    expect(await bodyScrollLocked(page)).toBe(true);
    await page.keyboard.press("Shift+Tab");
    expect(
      await page.evaluate(
        () => document.activeElement?.closest("[role=dialog]") !== null,
      ),
    ).toBe(true);

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(trigger).toBeFocused();
    expect(await bodyScrollLocked(page)).toBe(false);
    expect(problems).toEqual([]);
  });
});

test.describe("NetworkSwitcher fullScreenBelow={768} at 1280 px", () => {
  test.use({ viewport: { height: 800, width: 1280 } });

  test("stays the panel under the title, with no lock and no Close", async ({
    mount,
    page,
  }) => {
    const problems = collectProblems(page);
    await mount(<NetworkSwitcherPreview />);
    const trigger = page.getByRole("button", { name: /Acme network/ });
    await trigger.click();
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveCSS("box-shadow", "none");

    const panel = page.locator("#site-network");
    await expect(panel).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect((await panel.boundingBox())?.width).toBe(288);
    await expect(
      page.getByRole("button", { name: "Close sites" }),
    ).toBeHidden();
    await expect(page.getByText("Every Acme site")).toBeVisible();
    await expect(
      page.getByRole("searchbox", { name: "Search sites" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Search everything" }),
    ).toBeVisible();
    expect(await bodyScrollLocked(page)).toBe(false);

    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    expect(problems).toEqual([]);
  });
});
