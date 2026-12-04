import { expect, test } from "@playwright/experimental-ct-react";
import type { Page } from "@playwright/test";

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
  test.use({ reducedMotion: "reduce", viewport: { height: 844, width: 390 } });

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
    await trigger.click();
    await expect(
      page.getByRole("button", { name: "Close sites" }),
    ).toBeFocused();

    // Close, the header has no stop, then the search field.
    await page.keyboard.press("Tab");
    await expect(page.getByRole("searchbox")).toBeFocused();
    await page.keyboard.type("CAFE");
    await expect(page.getByRole("link", { name: "Café" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Site 1" })).toHaveCount(0);
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("link", { name: "Café" })).toBeFocused();

    await page.getByRole("searchbox").fill("zzz");
    await expect(page.getByRole("status")).toHaveText("No site matches “zzz”");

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

// A known limit, not a goal: the sheet is `position: fixed` inside the
// header, so an ancestor with a backdrop filter (or a transform or a filter)
// becomes its containing block and the sheet shrinks to that ancestor's box.
// site-header.mdx documents it.
test.describe("NetworkSwitcher sheet under a backdrop-filter ancestor at 390 px", () => {
  test.use({ viewport: { height: 844, width: 390 } });

  test("shrinks to the ancestor's box instead of the viewport", async ({
    mount,
    page,
  }) => {
    await mount(
      <NetworkSwitcherPreview
        headerWrapperStyle={{ backdropFilter: "blur(8px)" }}
      />,
    );
    await page.getByRole("button", { name: /Acme network/ }).click();
    const dialog = page.getByRole("dialog", { name: "Acme network" });
    await expect(dialog).toBeAttached();
    const wrapper = await page.getByTestId("header-wrapper").boundingBox();
    const sheet = await dialog.boundingBox();
    expect(wrapper?.height).toBeLessThan(100);
    expect(sheet).toEqual(wrapper);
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
    await page.getByRole("button", { name: /Acme network/ }).click();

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
