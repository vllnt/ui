import { expect } from "@playwright/experimental-ct-react";
import { test } from "../../../../playwright/ct";

import { ToastRestorePreview } from "./toast-restore.visual.fixture";

/**
 * What 0.3.0's sonner did that jsdom cannot show: where a toast sits, how it
 * is drawn, and how a real pointer moves it. Assertions on geometry and
 * computed style, not screenshots, so the suite needs no baselines.
 */

const TOAST = '[data-slot="toast"]';
const DESKTOP = { height: 800, width: 1280 };
const MOBILE = { height: 667, width: 375 };

type Box = { height: number; width: number; x: number; y: number };

type Boxed = { boundingBox: () => Promise<Box | null> };

const errors: string[] = [];

async function boxOf(locator: Boxed): Promise<Box> {
  const box = await locator.boundingBox();
  if (!box) {
    throw new Error("The toast has no box on the page");
  }
  return box;
}

test.beforeEach(({ page }) => {
  errors.length = 0;
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(message.text());
    }
  });
  page.on("pageerror", (error) => {
    errors.push(error.message);
  });
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

test.describe("Toast restored, in a real browser", () => {
  test("a toast with its own position shows in that corner", async ({
    mount,
    page,
  }, testInfo) => {
    await page.setViewportSize(DESKTOP);
    await mount(
      <ToastRestorePreview
        calls={[
          { options: { position: "top-left" }, title: "Corner" },
          { title: "Home" },
        ]}
      />,
    );
    const corner = page.locator(TOAST, { hasText: "Corner" });
    const home = page.locator(TOAST, { hasText: "Home" });
    await expect(corner).toHaveCSS("opacity", "1");
    await expect(home).toHaveCSS("opacity", "1");
    await expect(
      page.getByRole("region", { name: "Notifications (top-left)" }),
    ).toBeAttached();

    const cornerBox = await boxOf(corner);
    const homeBox = await boxOf(home);
    expect(cornerBox.x).toBeLessThan(DESKTOP.width / 2);
    expect(cornerBox.y).toBeLessThan(DESKTOP.height / 2);
    expect(homeBox.x).toBeGreaterThan(DESKTOP.width / 2);
    expect(homeBox.y).toBeGreaterThan(DESKTOP.height / 2);
    await page.screenshot({
      path: testInfo.outputPath("positions-desktop.png"),
    });
  });

  test("offset sets the distance from the edges, mobileOffset on a narrow screen", async ({
    mount,
    page,
  }, testInfo) => {
    await page.setViewportSize(DESKTOP);
    await mount(
      <ToastRestorePreview
        calls={[{ title: "Offset" }]}
        toaster={{
          mobileOffset: { left: 8, top: 6 },
          offset: { right: 12, top: 10 },
          position: "top-right",
        }}
      />,
    );
    const toast = page.locator(TOAST, { hasText: "Offset" });
    await expect(toast).toHaveCSS("opacity", "1");
    const wide = await boxOf(toast);
    expect(wide.y).toBeCloseTo(10, 0);
    expect(wide.x + wide.width).toBeCloseTo(DESKTOP.width - 12, 0);
    await page.screenshot({ path: testInfo.outputPath("offset-desktop.png") });

    await page.setViewportSize(MOBILE);
    await expect.poll(async () => (await boxOf(toast)).y).toBeCloseTo(6, 0);
    const narrow = await boxOf(toast);
    expect(narrow.x).toBeCloseTo(8, 0);
    expect(narrow.x + narrow.width).toBeLessThanOrEqual(MOBILE.width);
    await page.screenshot({ path: testInfo.outputPath("offset-mobile.png") });
  });

  test("a toast sits 32px from the edges by default", async ({
    mount,
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await mount(<ToastRestorePreview calls={[{ title: "Default offset" }]} />);
    const toast = page.locator(TOAST, { hasText: "Default offset" });
    await expect(toast).toHaveCSS("opacity", "1");
    const box = await boxOf(toast);
    expect(box.x + box.width).toBeCloseTo(DESKTOP.width - 32, 0);
    expect(box.y + box.height).toBeCloseTo(DESKTOP.height - 32, 0);
  });

  test("a toast leaves a touch drag to the swipe", async ({ mount, page }) => {
    await page.setViewportSize(MOBILE);
    await mount(<ToastRestorePreview calls={[{ title: "Touch drag" }]} />);
    const toast = page.locator(TOAST, { hasText: "Touch drag" });
    await expect(toast).toHaveCSS("opacity", "1");
    await expect(toast).toHaveCSS("touch-action", "none");
  });

  test("gap sets the space between expanded toasts", async ({
    mount,
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await mount(
      <ToastRestorePreview
        calls={[{ title: "Older" }, { title: "Newer" }]}
        toaster={{ expand: true, gap: 30 }}
      />,
    );
    const older = page.locator(TOAST, { hasText: "Older" });
    const newer = page.locator(TOAST, { hasText: "Newer" });
    await expect(newer).toHaveCSS("opacity", "1");
    await expect
      .poll(async () => {
        const above = await boxOf(older);
        const below = await boxOf(newer);
        return below.y - (above.y + above.height);
      })
      .toBeCloseTo(30, 0);
  });

  test("dir draws the text right to left, the toast stays in its corner", async ({
    mount,
    page,
  }, testInfo) => {
    await page.setViewportSize(DESKTOP);
    await mount(
      <ToastRestorePreview
        calls={[{ title: "Arabic" }]}
        toaster={{ dir: "rtl" }}
      />,
    );
    const toast = page.locator(TOAST, { hasText: "Arabic" });
    await expect(toast).toHaveCSS("opacity", "1");
    await expect(toast.locator('[dir="rtl"]')).toHaveCSS("direction", "rtl");
    await expect(toast).toHaveCSS("direction", "ltr");
    expect((await boxOf(toast)).x).toBeGreaterThan(DESKTOP.width / 2);
    await page.screenshot({ path: testInfo.outputPath("rtl-desktop.png") });
  });

  test("invert swaps the toast to the other theme", async ({
    mount,
    page,
  }, testInfo) => {
    await page.setViewportSize(MOBILE);
    await mount(
      <ToastRestorePreview
        calls={[
          { options: { invert: true }, title: "Inverted" },
          { title: "Plain" },
        ]}
        toaster={{ expand: true }}
      />,
    );
    const inverted = page.locator(TOAST, { hasText: "Inverted" });
    const plain = page.locator(TOAST, { hasText: "Plain" });
    await expect(inverted).toHaveCSS("opacity", "1");
    await expect(inverted).toHaveCSS("background-color", "rgb(0, 0, 0)");
    await expect(plain).not.toHaveCSS("background-color", "rgb(0, 0, 0)");
    await page.screenshot({ path: testInfo.outputPath("invert-mobile.png") });
  });

  test("swipeDirections lets a real pointer swipe a toast away in a listed direction", async ({
    mount,
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await mount(
      <ToastRestorePreview
        calls={[{ title: "Swipe me" }]}
        toaster={{ swipeDirections: ["left"] }}
      />,
    );
    const toast = page.locator(TOAST, { hasText: "Swipe me" });
    await expect(toast).toHaveCSS("opacity", "1");
    const box = await boxOf(toast);
    const y = box.y + box.height / 2;
    const x = box.x + box.width / 2;

    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 120, y, { steps: 6 });
    await page.mouse.up();
    await expect(toast).toBeVisible();

    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 120, y, { steps: 6 });
    await page.mouse.up();
    await expect(toast).toBeHidden();
  });

  test("a mouse drag that starts on the title selects it instead of swiping the toast away", async ({
    mount,
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await mount(
      <ToastRestorePreview
        calls={[{ title: "Select this title" }]}
        toaster={{ swipeDirections: ["left"] }}
      />,
    );
    const toast = page.locator(TOAST, { hasText: "Select this title" });
    await expect(toast).toHaveCSS("opacity", "1");
    const title = await boxOf(toast.getByText("Select this title"));
    const y = title.y + title.height / 2;
    const x = title.x + 8;

    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 120, y, { steps: 6 });
    await page.mouse.up();
    await expect(toast).toBeVisible();
  });

  test("the default swipe goes toward the other side in a right-to-left page", async ({
    mount,
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await page.evaluate(() => {
      document.documentElement.dir = "rtl";
    });
    await mount(<ToastRestorePreview calls={[{ title: "Mirrored" }]} />);
    const toast = page.locator(TOAST, { hasText: "Mirrored" });
    await expect(toast).toHaveCSS("opacity", "1");
    const box = await boxOf(toast);
    const y = box.y + box.height / 2;
    const x = box.x + box.width / 2;

    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 60, y, { steps: 6 });
    await page.mouse.up();
    await expect(toast).toBeVisible();

    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 120, y, { steps: 6 });
    await page.mouse.up();
    await expect(toast).toBeHidden();
  });

  test("hotkey moves focus to the toasts", async ({ mount, page }) => {
    await page.setViewportSize(DESKTOP);
    await mount(
      <ToastRestorePreview
        calls={[{ title: "Focus me" }]}
        toaster={{ hotkey: ["altKey", "KeyY"] }}
      />,
    );
    await expect(page.locator(TOAST, { hasText: "Focus me" })).toHaveCSS(
      "opacity",
      "1",
    );
    await page.keyboard.press("Alt+KeyY");
    await expect(
      page.locator('[data-slot="toast-region"]:focus-within'),
    ).toHaveCount(1);
  });
});
