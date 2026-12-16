import { expect } from "@playwright/experimental-ct-react";
import { test } from "../../../../playwright/ct";
import type { Locator } from "playwright/test";

import { FlowDiagram } from "./flow-diagram";

/**
 * What jsdom cannot show about FlowDiagram: how tall the canvas is in the
 * fullscreen dialog, and that the diagram in the page keeps the height it was
 * given. Assertions read boxes, not screenshots, so the suite needs no
 * baselines.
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
const TITLES = [undefined, "Pipeline"] as const;

const HEADER_HEIGHT = 48;
const TITLE_ROW_ALLOWANCE = 40;
const BORDER_ALLOWANCE = 4;
const INLINE_HEIGHT = 400;
/** A node at a fractional position can read a hair under 1 and still be fully in view. */
const FULLY_IN_VIEW = 0.99;

function describeCase(
  size: (typeof SIZES)[number],
  title: string | undefined,
): string {
  return `${size.width}px ${title ? "with" : "without"} a title`;
}

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) {
    throw new Error("The element has no box on the page");
  }
  return box;
}

test.describe("FlowDiagram fullscreen, in a real browser", () => {
  for (const size of SIZES) {
    for (const title of TITLES) {
      test(`the canvas fills the dialog body at ${describeCase(size, title)}`, async ({
        mount,
        page,
      }) => {
        await page.setViewportSize(size);
        await mount(
          <FlowDiagram
            allowFullscreen
            edges={edges}
            height={INLINE_HEIGHT}
            nodes={nodes}
            title={title}
          />,
        );
        await page.getByLabel("Fullscreen", { exact: true }).click();
        const dialog = page.getByRole("dialog", {
          name: "Flow diagram fullscreen view",
        });
        await expect(dialog).toBeVisible();
        const canvas = dialog.locator(".react-flow");
        const dialogBox = await boxOf(dialog);

        await expect
          .poll(async () => (await boxOf(canvas)).height, {
            message: "the canvas height in the dialog",
          })
          .toBeGreaterThan(
            dialogBox.height - HEADER_HEIGHT - TITLE_ROW_ALLOWANCE,
          );
        const canvasBox = await boxOf(canvas);
        expect(
          dialogBox.y + dialogBox.height - (canvasBox.y + canvasBox.height),
        ).toBeLessThan(BORDER_ALLOWANCE);
        for (const node of await dialog.locator(".react-flow__node").all()) {
          await expect(node).toBeInViewport({ ratio: FULLY_IN_VIEW });
        }
      });
    }
  }
});

test.describe("FlowDiagram inline, in a real browser", () => {
  for (const size of SIZES) {
    for (const title of TITLES) {
      test(`the canvas keeps its height prop at ${describeCase(size, title)}`, async ({
        mount,
        page,
      }) => {
        await page.setViewportSize(size);
        await mount(
          <FlowDiagram
            edges={edges}
            height={INLINE_HEIGHT}
            nodes={nodes}
            title={title}
          />,
        );
        const canvas = page.locator(".react-flow");
        const frame = canvas.locator("xpath=..");
        await expect(page.locator(".react-flow__node").first()).toBeVisible();

        const frameBox = await boxOf(frame);
        const rootBox = await boxOf(page.locator("#root"));
        expect(frameBox.height).toBe(INLINE_HEIGHT);
        expect(frameBox.width).toBe(rootBox.width);
        expect((await boxOf(canvas)).height).toBeGreaterThan(
          INLINE_HEIGHT - BORDER_ALLOWANCE * 2,
        );
        await expect(page.locator(".react-flow__node").first()).toBeInViewport({
          ratio: FULLY_IN_VIEW,
        });
      });
    }
  }
});
