import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor, within } from "storybook/test";

import { demoPlay, entered } from "../../../../.storybook/demo";

import { FlowDiagram } from "./flow-diagram";

const meta = {
  args: {
    edges: [
      { id: "e1-2", source: "1", target: "2" },
      { id: "e2-3", source: "2", target: "3" },
    ],
    nodes: [
      {
        data: { description: "Entry point", label: "Start" },
        id: "1",
        position: { x: 0, y: 0 },
      },
      {
        data: { description: "Processing step", label: "Process" },
        id: "2",
        position: { x: 200, y: 0 },
      },
      {
        data: { description: "Final step", label: "End" },
        id: "3",
        position: { x: 400, y: 0 },
      },
    ],
  },
  component: FlowDiagram,
  title: "Data/FlowDiagram",
} satisfies Meta<typeof FlowDiagram>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** The canvas zoom React Flow applies to its viewport, from its transform. */
const viewportZoom = (root: Element): number => {
  const style = root
    .querySelector(".react-flow__viewport")
    ?.getAttribute("style");
  const match = /scale\(([\d.]+)\)/.exec(style ?? "");
  return match ? Number(match[1]) : Number.NaN;
};

/**
 * React Flow and the fullscreen dialog load on demand: on a busy machine that
 * takes longer than a query's default second.
 */
const LAZY_LOAD_TIMEOUT = 10_000;

const nextFrame = (): Promise<number> =>
  new Promise((resolve) => requestAnimationFrame(resolve));

/**
 * The zoom once React Flow has measured the nodes and its initial fit has
 * finished: the same reading across a few frames. Read earlier, it can be
 * the zoom of 1 the canvas starts at.
 */
const settledZoom = async (root: Element): Promise<number> => {
  await waitFor(() =>
    expect(root.querySelector(".react-flow__node")).toBeVisible(),
  );
  let previous = viewportZoom(root);
  for (;;) {
    for (let frame = 0; frame < 5; frame += 1) await nextFrame();
    const current = viewportZoom(root);
    if (Number.isFinite(current) && current === previous) return current;
    previous = current;
  }
};

/**
 * Zooms out twice (each press takes 0.2 off the canvas zoom), fits the view
 * again, then opens the diagram fullscreen and closes it. It zooms out, not
 * in: the fitted zoom can already be the maximum, 2.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 10000 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const zoomOut = await canvas.findByRole(
      "button",
      { name: "Zoom out" },
      { timeout: LAZY_LOAD_TIMEOUT },
    );
    const fitted = await settledZoom(canvasElement);
    await demo.click(zoomOut);
    await waitFor(() =>
      expect(viewportZoom(canvasElement)).toBeCloseTo(fitted - 0.2, 2),
    );
    await demo.click(zoomOut);
    await waitFor(() =>
      expect(viewportZoom(canvasElement)).toBeCloseTo(fitted - 0.4, 2),
    );
    await demo.click(canvas.getByRole("button", { name: "Fit view" }));
    await waitFor(() =>
      expect(viewportZoom(canvasElement)).toBeCloseTo(fitted, 2),
    );
    await demo.click(canvas.getByRole("button", { name: "Fullscreen" }));
    const dialog = await entered(
      await page.findByRole(
        "dialog",
        { name: "Flow diagram fullscreen view" },
        { timeout: LAZY_LOAD_TIMEOUT },
      ),
    );
    await expect(await within(dialog).findByText("Process")).toBeVisible();
    await demo.wait(900);
    await demo.click(
      within(dialog).getByRole("button", { name: "Close fullscreen" }),
    );
    await waitFor(() => expect(page.queryByRole("dialog")).toBeNull());
    await expect(
      await canvas.findByRole("button", { name: "Fullscreen" }),
    ).toBeVisible();
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
