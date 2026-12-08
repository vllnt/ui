import { expect } from "@playwright/experimental-ct-react";
import { test } from "../../../../playwright/ct";
import type { Page } from "playwright/test";

import { FlowDiagram } from "./flow-diagram";

/**
 * Where the Zoom in and Zoom out buttons move the real viewport, which the
 * @xyflow/react mock in jsdom cannot show. Assertions read the transform of
 * the viewport before and after a press, not screenshots, so the suite needs
 * no baselines.
 */

const nodes = [
  { data: { label: "Start" }, id: "1", position: { x: 0, y: 0 } },
  { data: { label: "Middle" }, id: "2", position: { x: 200, y: 100 } },
  { data: { label: "End" }, id: "3", position: { x: 400, y: 0 } },
];
const edges = [
  { id: "e1-2", source: "1", target: "2" },
  { id: "e2-3", source: "2", target: "3" },
];

const SIZES = [
  { height: 1080, width: 1920 },
  { height: 1024, width: 768 },
  { height: 667, width: 375 },
] as const;

/** The zoom range React Flow keeps when a diagram sets no minZoom or maxZoom. */
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2;
const ZOOM_STEP = 0.2;
/** A ctrl+wheel of this size moves the zoom by a clear step, and of the next size it hits a limit. */
const WHEEL_STEP = 150;
const WHEEL_TO_LIMIT = 2000;

type Size = (typeof SIZES)[number];

async function viewportZoom(page: Page): Promise<number> {
  return page.evaluate(() => {
    const element = document.querySelector(".react-flow__viewport");
    return element
      ? new DOMMatrixReadOnly(getComputedStyle(element).transform).a
      : Number.NaN;
  });
}

/** Reads the zoom once the 200 ms animation, the fit or a wheel has stopped moving it. */
async function settledZoom(page: Page): Promise<number> {
  let last = Number.NaN;
  await expect
    .poll(
      async () => {
        const zoom = await viewportZoom(page);
        const stable = zoom === last;
        last = zoom;
        return stable;
      },
      { intervals: [120], message: "the viewport kept moving" },
    )
    .toBe(true);
  return last;
}

/** Presses a zoom button and expects the viewport to land one step from where it stood. */
async function pressAndExpectStep(
  page: Page,
  label: "Zoom in" | "Zoom out",
  direction: -1 | 1,
): Promise<number> {
  const before = await settledZoom(page);
  const want = Math.min(
    MAX_ZOOM,
    Math.max(MIN_ZOOM, before + direction * ZOOM_STEP),
  );
  await page.getByLabel(label, { exact: true }).click();
  await expect
    .poll(async () => viewportZoom(page), {
      message: `${label} from ${before.toFixed(3)}`,
    })
    .toBeCloseTo(want, 2);
  return settledZoom(page);
}

async function wheelZoom(page: Page, size: Size, deltaY: number) {
  await page.mouse.move(size.width / 2, 150);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, deltaY);
  await page.keyboard.up("Control");
}

for (const size of SIZES) {
  test.describe(`FlowDiagram zoom buttons at ${size.width}px, in a real browser`, () => {
    test.beforeEach(async ({ mount, page }) => {
      await page.setViewportSize(size);
      await mount(
        <FlowDiagram
          allowFullscreen
          edges={edges}
          height={400}
          nodes={nodes}
        />,
      );
      await expect(page.locator(".react-flow__node").first()).toBeVisible();
    });

    test("step from the fitted viewport, not from 1", async ({ page }) => {
      await pressAndExpectStep(page, "Zoom in", 1);
      await pressAndExpectStep(page, "Zoom in", 1);
      await pressAndExpectStep(page, "Zoom out", -1);
      await pressAndExpectStep(page, "Zoom out", -1);
      await pressAndExpectStep(page, "Zoom out", -1);
    });

    test("step from where Fit view left the viewport", async ({ page }) => {
      const fitted = await settledZoom(page);
      await pressAndExpectStep(page, "Zoom out", -1);
      await pressAndExpectStep(page, "Zoom out", -1);
      await page.getByLabel("Fit view", { exact: true }).click();
      await expect.poll(async () => viewportZoom(page)).toBeCloseTo(fitted, 2);
      await pressAndExpectStep(page, "Zoom out", -1);
      await pressAndExpectStep(page, "Zoom in", 1);
      await pressAndExpectStep(page, "Zoom in", 1);
    });

    test("step from where a wheel zoom left the viewport", async ({ page }) => {
      const before = await settledZoom(page);
      await wheelZoom(page, size, WHEEL_STEP);
      const afterWheel = await settledZoom(page);
      expect(Math.abs(afterWheel - before)).toBeGreaterThan(0.02);

      await pressAndExpectStep(page, "Zoom in", 1);
      await pressAndExpectStep(page, "Zoom out", -1);
    });

    test("stop at the zoom limits and step back from them", async ({
      page,
    }) => {
      await wheelZoom(page, size, -WHEEL_TO_LIMIT);
      expect(await settledZoom(page)).toBeCloseTo(MAX_ZOOM, 2);
      expect(await pressAndExpectStep(page, "Zoom in", 1)).toBeCloseTo(
        MAX_ZOOM,
        2,
      );
      await pressAndExpectStep(page, "Zoom out", -1);

      await wheelZoom(page, size, WHEEL_TO_LIMIT);
      expect(await settledZoom(page)).toBeCloseTo(MIN_ZOOM, 2);
      expect(await pressAndExpectStep(page, "Zoom out", -1)).toBeCloseTo(
        MIN_ZOOM,
        2,
      );
      await pressAndExpectStep(page, "Zoom in", 1);
    });
  });
}
