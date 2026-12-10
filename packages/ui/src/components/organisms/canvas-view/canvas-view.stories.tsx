import { useRef, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fireEvent, fn } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";
import { ZoomHUD } from "../../molecules/zoom-hud/zoom-hud";

import {
  CanvasView,
  type CanvasViewHandle,
  type CanvasViewport,
} from "./canvas-view";

const meta = {
  component: CanvasView,
  render: () => (
    <CanvasView
      className="h-[560px]"
      defaultViewport={{ x: 64, y: 48, zoom: 1 }}
      overlay={
        <div className="pointer-events-auto absolute bottom-4 right-4">
          <ZoomHUD zoom={1} />
        </div>
      }
    >
      <div className="relative h-[1000px] w-[1400px]">
        <div className="absolute left-20 top-16 w-72 rounded-3xl border border-border/60 bg-background/85 p-4 shadow-sm">
          Canvas objects can live on a calm spatial surface.
        </div>
        <div className="absolute left-[32rem] top-[22rem] w-64 rounded-3xl border border-border/60 bg-background/85 p-4 shadow-sm">
          Pan with space-drag and zoom with modified wheel input.
        </div>
      </div>
    </CanvasView>
  ),
  title: "Layout/CanvasView",
} satisfies Meta<typeof CanvasView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

const viewportOf = (element: HTMLElement) =>
  JSON.parse(element.dataset.viewport ?? "null") as unknown;

/**
 * Pans with the arrow keys, zooms with plus and control-wheel, resets with
 * zero, then pans by holding space and dragging. Each step reports the new
 * viewport through `onViewportChange`.
 */
export const PanAndZoom: Story = {
  args: { onViewportChange: fn() },
  play: async ({ args, canvas, userEvent }) => {
    const workspace = canvas.getByRole("region", { name: "Canvas workspace" });
    await userEvent.tab();
    await expect(workspace).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}{ArrowDown}");
    await expect(viewportOf(workspace)).toEqual({ x: 24, y: 8, zoom: 1 });
    await userEvent.keyboard("+");
    await expect(args.onViewportChange).toHaveBeenLastCalledWith({
      x: 24,
      y: 8,
      zoom: 1.1,
    });
    fireEvent.wheel(workspace, { ctrlKey: true, deltaY: -100 });
    await expect(viewportOf(workspace)).toEqual({ x: 24, y: 8, zoom: 1.2 });
    await userEvent.keyboard("0");
    await expect(viewportOf(workspace)).toEqual({ x: 64, y: 48, zoom: 1 });
    await userEvent.keyboard("[Space>]");
    await userEvent.pointer([
      {
        coords: { clientX: 200, clientY: 200 },
        keys: "[MouseLeft>]",
        target: workspace,
      },
      { coords: { clientX: 260, clientY: 230 }, target: workspace },
      { keys: "[/MouseLeft]", target: workspace },
    ]);
    await userEvent.keyboard("[/Space]");
    await expect(viewportOf(workspace)).toEqual({ x: 124, y: 78, zoom: 1 });
  },
  render: (args) => (
    <CanvasView
      className="h-[560px]"
      defaultViewport={{ x: 64, y: 48, zoom: 1 }}
      onViewportChange={args.onViewportChange}
    >
      <div className="relative h-[1000px] w-[1400px]">
        <div className="absolute left-20 top-16 w-72 rounded-3xl border border-border/60 bg-background/85 p-4 shadow-sm">
          Canvas objects can live on a calm spatial surface.
        </div>
      </div>
    </CanvasView>
  ),
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};

const DEMO_VIEWPORT: CanvasViewport = { x: 24, y: 20, zoom: 1 };
const DEMO_ZOOM_STEP = 0.2;

function CanvasViewDemo() {
  const canvasRef = useRef<CanvasViewHandle>(null);
  const [viewport, setViewport] = useState<CanvasViewport>(DEMO_VIEWPORT);

  const handleZoomIn = () => {
    canvasRef.current?.setViewport({
      ...viewport,
      zoom: viewport.zoom + DEMO_ZOOM_STEP,
    });
  };

  const handleZoomOut = () => {
    canvasRef.current?.setViewport({
      ...viewport,
      zoom: viewport.zoom - DEMO_ZOOM_STEP,
    });
  };

  const handleReset = () => {
    canvasRef.current?.resetViewport();
  };

  return (
    <CanvasView
      className="mx-auto h-[280px] min-h-0 max-w-2xl"
      defaultViewport={DEMO_VIEWPORT}
      onViewportChange={setViewport}
      overlay={
        <div className="pointer-events-auto absolute bottom-3 left-3">
          <ZoomHUD
            onReset={handleReset}
            onZoomIn={handleZoomIn}
            onZoomOut={handleZoomOut}
            zoom={viewport.zoom}
          />
        </div>
      }
      ref={canvasRef}
      zoomStep={DEMO_ZOOM_STEP}
    >
      <div className="relative h-[480px] w-[640px]">
        <div className="absolute left-4 top-4 w-56 rounded-xl border border-border/70 bg-background/90 p-3 text-sm shadow-sm">
          <p className="font-medium text-foreground">Architecture map</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Use the zoom controls to inspect canvas nodes.
          </p>
        </div>
        <div className="absolute left-64 top-16 w-48 rounded-xl border border-border/70 bg-background/90 p-3 text-sm shadow-sm">
          <p className="font-medium text-foreground">Sync worker</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Viewport updates scale smoothly.
          </p>
        </div>
      </div>
    </CanvasView>
  );
}

/** Zooms the spatial canvas in via the overlay HUD controls. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 4700 } },
  play: demoPlay(async (demo, { canvas }) => {
    const workspace = canvas.getByRole("region", { name: "Canvas workspace" });
    await expect(canvas.getByText("100%")).toBeVisible();
    await demo.click(canvas.getByRole("button", { name: "Zoom in" }));
    await expect(canvas.getByText("120%")).toBeVisible();
    await demo.click(canvas.getByRole("button", { name: "Zoom in" }));
    await expect(canvas.getByText("140%")).toBeVisible();
    await expect(viewportOf(workspace)).toEqual({ x: 24, y: 20, zoom: 1.4 });
  }),
  render: () => <CanvasViewDemo />,
  tags: ["demo", "visual-skip"],
};
