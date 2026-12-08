import { expect } from "@playwright/experimental-ct-react";
import { test } from "../../../../playwright/ct";

import { ResizableRestorePreview } from "./resizable-restore.visual.fixture";

/**
 * What react-resizable-panels did in 0.3.0 that jsdom cannot show: pixel sizes
 * on a real layout, a real pointer on a handle, and the double click and F6
 * that go with it. Assertions on geometry and attributes, not screenshots, so
 * the suite needs no baselines.
 */

const DESKTOP = { height: 800, width: 1280 };
const MOBILE = { height: 667, width: 375 };
const SIDE = "#side";
const FIRST = "#first";
const SECOND = "#second";

type Box = { height: number; width: number; x: number; y: number };

type Boxed = { boundingBox: () => Promise<Box | null> };

const errors: string[] = [];

async function boxOf(locator: Boxed): Promise<Box> {
  const box = await locator.boundingBox();
  if (!box) {
    throw new Error("The element has no box on the page");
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

for (const [name, viewport] of [
  ["desktop", DESKTOP],
  ["mobile", MOBILE],
] as const) {
  test.describe(`Resizable restored, in a real browser at ${name} width`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize(viewport);
    });

    test("a number is pixels, so the sidebar is 240px wide", async ({
      mount,
      page,
    }, testInfo) => {
      await mount(<ResizableRestorePreview />);
      await expect
        .poll(async () => Math.round((await boxOf(page.locator(SIDE))).width))
        .toBe(240);
      await page.screenshot({ path: testInfo.outputPath(`sizes-${name}.png`) });
    });

    test("a pointer drags the handle, and data-separator follows it", async ({
      mount,
      page,
    }) => {
      await mount(<ResizableRestorePreview />);
      const handle = page.locator(FIRST);
      await expect(handle).toHaveAttribute("data-separator", "inactive");
      const start = await boxOf(handle);
      const x = start.x + start.width / 2;
      const y = start.y + start.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 20, y, { steps: 4 });
      await expect(handle).toHaveAttribute("data-separator", "active");
      await page.mouse.move(x + 40, y, { steps: 4 });
      await page.mouse.up();
      await expect
        .poll(async () => Math.round((await boxOf(page.locator(SIDE))).width))
        .toBeGreaterThan(260);
      await expect(page.getByTestId("log")).toContainText("changed user");
      await expect(page.getByTestId("log")).toContainText("resize");
    });

    test("a double click resets the sidebar to its defaultSize and does not collapse it", async ({
      mount,
      page,
    }) => {
      await mount(<ResizableRestorePreview />);
      const handle = page.locator(FIRST);
      await handle.focus();
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("ArrowRight");
      await expect
        .poll(async () => Math.round((await boxOf(page.locator(SIDE))).width))
        .toBeGreaterThan(250);
      const box = await boxOf(handle);
      await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
      await expect
        .poll(async () => Math.round((await boxOf(page.locator(SIDE))).width))
        .toBe(240);
    });

    test("F6 moves focus from separator to separator", async ({
      mount,
      page,
    }) => {
      await mount(<ResizableRestorePreview />);
      await page.locator(FIRST).focus();
      await page.keyboard.press("F6");
      await expect(page.locator(SECOND)).toBeFocused();
      await page.keyboard.press("F6");
      await expect(page.locator(FIRST)).toBeFocused();
      await page.keyboard.press("Shift+F6");
      await expect(page.locator(SECOND)).toBeFocused();
      await expect(page.locator(SECOND)).toHaveAttribute(
        "data-separator",
        "focus",
      );
    });

    test("an arrow key moves a handle 5%", async ({ mount, page }) => {
      await mount(<ResizableRestorePreview />);
      const handle = page.locator(FIRST);
      await handle.focus();
      const before = Number(await handle.getAttribute("aria-valuenow"));
      await page.keyboard.press("ArrowRight");
      await expect(handle).toHaveAttribute(
        "aria-valuenow",
        String(before + 5),
      );
    });

    test("a disabled panel stays as it is, and so does its handle", async ({
      mount,
      page,
    }) => {
      await mount(<ResizableRestorePreview asideDisabled />);
      const handle = page.locator(SECOND);
      await expect(handle).toHaveAttribute("aria-disabled", "true");
      const before = await boxOf(page.locator("#aside"));
      const box = await boxOf(handle);
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x - 40, box.y + box.height / 2, { steps: 4 });
      await page.mouse.up();
      const after = await boxOf(page.locator("#aside"));
      expect(Math.round(after.width)).toBe(Math.round(before.width));
    });
  });
}
