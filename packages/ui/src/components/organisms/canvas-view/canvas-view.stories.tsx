import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fireEvent, fn } from "storybook/test";

import { CanvasView } from "./canvas-view";
import { ZoomHUD } from "../../molecules/zoom-hud/zoom-hud";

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
