import { expect } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "playwright/test";

import { expectRendered, test } from "../../../../playwright/ct";

import { SocialFAB } from "./social-fab";
import {
  SocialFabBetweenButtons,
  SocialFabRecordingEvents,
} from "./social-fab.visual.fixture";

/**
 * Makes the next mouse press on `button` behave as in Safari and macOS Firefox:
 * the press moves no focus onto the button, and the focused element blurs with
 * nothing receiving focus (`relatedTarget` is null). Chromium focuses the
 * pressed button instead, so a press there never shows the problem on its own.
 */
async function pressWithoutTakingFocus(button: Locator): Promise<void> {
  await button.evaluate((element) => {
    element.addEventListener(
      "mousedown",
      (event) => {
        event.preventDefault();
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
      },
      { once: true },
    );
  });
}

async function openAndStartCopyTouch(page: Page) {
  const main = page.locator("button[aria-label]");
  const copy = page.getByRole("button", { name: "Copy link" });
  await main.focus();
  await page.keyboard.press("Enter");
  await expect(main).toHaveAttribute("aria-expanded", "true");
  await page.addStyleTag({ content: "button { touch-action: none; }" });
  const box = await copy.boundingBox();
  if (!box) throw new Error("Expected Copy link to have a bounding box");

  const session = await page.context().newCDPSession(page);
  await session.send("Input.dispatchTouchEvent", {
    touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
    type: "touchStart",
  });
  return { main, session };
}

test.describe("SocialFAB Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <SocialFAB
        actions={[
          { id: "1", label: "Copy Link", onClick: () => {} },
          { id: "2", label: "Bookmark", onClick: () => {} },
        ]}
        labels={{ close: "Close", share: "Share" }}
      />,
    );
    await expectRendered(page);
  });

  test("keeps the share list open while the mouse travels to it, then closes with the FAB", async ({
    mount,
    page,
  }) => {
    await mount(<SocialFabBetweenButtons />);
    const main = page.locator("button[aria-label]");
    const share = page.getByRole("button", { exact: true, name: "Share" });
    const platform = page.getByRole("button", { name: "Example Network" });

    await main.hover();
    await expect(main).toHaveAttribute("aria-expanded", "true");
    await share.hover();
    await expect(platform).toBeVisible();

    const shareBox = await share.boundingBox();
    const platformBox = await platform.boundingBox();
    if (!shareBox || !platformBox) throw new Error("Expected both boxes");
    expect(
      shareBox.y - (platformBox.y + platformBox.height),
      "the list sits apart from Share, so the pointer crosses a gap",
    ).toBeGreaterThan(0);

    await page.mouse.move(
      platformBox.x + platformBox.width / 2,
      platformBox.y + platformBox.height / 2,
      { steps: 20 },
    );
    await expect(platform).toBeVisible();
    await expect(share).toHaveAttribute("aria-expanded", "true");
    await expect(main).toHaveAttribute("aria-expanded", "true");

    await page.mouse.move(5, 5, { steps: 10 });
    await expect(main).toHaveAttribute("aria-expanded", "false");
    await expect(platform).toHaveCount(0);
  });

  test("closes the panel and the share list when Tab leaves the FAB", async ({
    mount,
    page,
  }) => {
    await mount(<SocialFabBetweenButtons />);
    const main = page.locator("button[aria-label]");
    const platform = page.getByRole("button", { name: "Example Network" });

    await page.getByRole("button", { name: "Before the FAB" }).focus();
    await page.keyboard.press("Tab");
    await expect(main).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(main).toHaveAttribute("aria-expanded", "true");

    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Shift+Tab");
    await expect(platform).toBeVisible();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(main).toBeFocused();
    await expect(main).toHaveAttribute("aria-expanded", "true");
    await expect(platform).toBeVisible();

    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("button", { name: "After the FAB" }),
    ).toBeFocused();
    await expect(main).toHaveAttribute("aria-expanded", "false");
    await expect(platform).toHaveCount(0);
  });

  test("keeps the panel open on Tab out at a mobile width", async ({
    mount,
    page,
  }) => {
    await page.setViewportSize({ height: 844, width: 390 });
    await mount(<SocialFabBetweenButtons />);
    const main = page.locator("button[aria-label]");

    await main.click();
    await expect(main).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("button", { name: "After the FAB" }),
    ).toBeFocused();
    await expect(main).toHaveAttribute("aria-expanded", "true");
  });
});

const COLOR_SCHEMES = ["light", "dark"] as const;

test.describe("SocialFAB touch presses after keyboard opening", () => {
  test.use({ hasTouch: true });

  for (const width of [1280, 390]) {
    test(`runs Copy link once without taking focus at ${width}px`, async ({
      mount,
      page,
    }) => {
      await page.setViewportSize({ height: 844, width });
      await mount(<SocialFabRecordingEvents />);
      const main = page.locator("button[aria-label]");
      const copy = page.getByRole("button", { name: "Copy link" });

      await main.focus();
      await page.keyboard.press("Enter");
      await expect(main).toHaveAttribute("aria-expanded", "true");

      await pressWithoutTakingFocus(copy);
      await copy.tap();
      await expect(page.getByLabel("Actions run")).toHaveText("copy");
      await expect(page.locator("body")).toBeFocused();
      await expect(page.getByLabel("Closes reported")).not.toContainText(
        "blur",
      );

      if (width === 390) {
        await expect(main).toHaveAttribute("aria-expanded", "true");
      }
    });
  }

  for (const { release, width } of [
    { release: "outside", width: 1280 },
    { release: "outside", width: 390 },
    { release: "on the right edge", width: 1280 },
    { release: "on the bottom edge", width: 1280 },
  ] as const) {
    test(`closes after a touch drag releases ${release} at ${width}px without running the action`, async ({
      mount,
      page,
    }) => {
      await page.setViewportSize({ height: 844, width });
      await mount(<SocialFabRecordingEvents />);
      const { main, session } = await openAndStartCopyTouch(page);
      const root = main.locator("..");
      const fab = await root.boundingBox();
      if (!fab) throw new Error("Expected the FAB to have a bounding box");
      const releasePoints = {
        "on the bottom edge": {
          x: fab.x + fab.width / 2,
          y: fab.y + fab.height,
        },
        "on the right edge": {
          x: fab.x + fab.width,
          y: fab.y + fab.height / 2,
        },
        outside: { x: 5, y: 5 },
      };
      const releasePoint = releasePoints[release];
      const hitsFab = await root.evaluate(
        (element, { x, y }) =>
          element.contains(element.ownerDocument.elementFromPoint(x, y)),
        releasePoint,
      );
      expect(hitsFab, "Chromium hit-tests the release outside the FAB").toBe(
        false,
      );

      await session.send("Input.dispatchTouchEvent", {
        touchPoints: [releasePoint],
        type: "touchMove",
      });
      await expect(main).toHaveAttribute("aria-expanded", "true");
      await session.send("Input.dispatchTouchEvent", {
        touchPoints: [],
        type: "touchEnd",
      });

      await expect(page.getByLabel("Actions run")).toHaveText("");
      await expect(main).toHaveAttribute("aria-expanded", "false");
      await expect(page.getByLabel("Closes reported")).toHaveText("drag_out");
    });
  }

  test("reports Escape once when a touch drag releases after dismissal", async ({
    mount,
    page,
  }) => {
    await page.setViewportSize({ height: 844, width: 1280 });
    await mount(<SocialFabRecordingEvents />);
    const { main, session } = await openAndStartCopyTouch(page);

    await session.send("Input.dispatchTouchEvent", {
      touchPoints: [{ x: 5, y: 5 }],
      type: "touchMove",
    });
    await expect(main).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape");
    await expect(main).toHaveAttribute("aria-expanded", "false");
    await session.send("Input.dispatchTouchEvent", {
      touchPoints: [],
      type: "touchEnd",
    });

    await expect(page.getByLabel("Actions run")).toHaveText("");
    await expect(main).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByLabel("Closes reported")).toHaveText("escape");
  });
});

test("closes after a mouse drag releases outside at 390px without running the action", async ({
  mount,
  page,
}) => {
  await page.setViewportSize({ height: 844, width: 390 });
  await mount(<SocialFabRecordingEvents />);
  const main = page.locator("button[aria-label]");
  const copy = page.getByRole("button", { name: "Copy link" });

  await main.focus();
  await page.keyboard.press("Enter");
  await copy.hover();
  await page.mouse.down();
  await page.mouse.move(5, 5, { steps: 10 });
  await expect(main).toHaveAttribute("aria-expanded", "true");
  await page.mouse.up();

  await expect(page.getByLabel("Actions run")).toHaveText("");
  await expect(main).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByLabel("Closes reported")).toHaveText("drag_out");
});

for (const scheme of COLOR_SCHEMES) {
  test.describe(`SocialFAB mouse press after keyboard opening, ${scheme}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.evaluate((dark) => {
        document.documentElement.classList.toggle("dark", dark);
      }, scheme === "dark");
    });

    test("runs the action once and stays open while the button is held", async ({
      mount,
      page,
    }) => {
      await mount(<SocialFabRecordingEvents />);
      const main = page.locator("button[aria-label]");
      const copy = page.getByRole("button", { name: "Copy link" });
      const actionsRun = page.getByLabel("Actions run");
      const closes = page.getByLabel("Closes reported");

      await main.focus();
      await page.keyboard.press("Enter");
      await expect(main).toHaveAttribute("aria-expanded", "true");

      await copy.hover();
      await pressWithoutTakingFocus(copy);
      await page.mouse.down();
      const focusedWhileHeld = await page.evaluate(
        () => document.activeElement?.tagName,
      );
      expect(
        focusedWhileHeld,
        "the press moved focus off every FAB button, as in Safari",
      ).toBe("BODY");
      await page.evaluate(
        () =>
          new Promise<void>((resolve) => {
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                resolve();
              });
            });
          }),
      );
      await expect(
        main,
        "the FAB stays open while the button is held",
      ).toHaveAttribute("aria-expanded", "true");

      await page.mouse.up();
      await expect(actionsRun).toHaveText("copy");
      await expect(closes).toHaveText("");
      await expect(main).toHaveAttribute("aria-expanded", "true");
    });

    test("closes on Tab out once a press released outside the FAB has ended", async ({
      mount,
      page,
    }) => {
      await mount(<SocialFabRecordingEvents />);
      const main = page.locator("button[aria-label]");
      const copy = page.getByRole("button", { name: "Copy link" });
      const actionsRun = page.getByLabel("Actions run");
      const closes = page.getByLabel("Closes reported");

      await main.focus();
      await page.keyboard.press("Enter");
      await copy.hover();
      await pressWithoutTakingFocus(copy);
      await page.mouse.down();
      await expect(main).toHaveAttribute("aria-expanded", "true");

      await page.mouse.move(5, 5, { steps: 10 });
      await page.mouse.up();
      await expect(main).toHaveAttribute("aria-expanded", "false");
      await expect(closes).toHaveText("hover_leave");
      await expect(actionsRun).toHaveText("");

      await main.focus();
      await page.keyboard.press("Enter");
      await expect(main).toHaveAttribute("aria-expanded", "true");
      await page.keyboard.press("Tab");
      await expect(
        page.getByRole("button", { name: "After the FAB" }),
      ).toBeFocused();
      await expect(main).toHaveAttribute("aria-expanded", "false");
      await expect(closes).toHaveText("hover_leave,blur");
    });
  });
}
