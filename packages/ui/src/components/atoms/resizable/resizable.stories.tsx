import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "./resizable";

const meta = {
  component: ResizablePanelGroup,
  title: "Utility/Resizable",
} satisfies Meta<typeof ResizablePanelGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <ResizablePanelGroup
      className="min-h-[200px] max-w-md rounded-lg border"
      direction="horizontal"
    >
      <ResizablePanel defaultSize="50%">
        <div className="flex h-full items-center justify-center p-6">
          <span className="font-semibold">Panel One</span>
        </div>
      </ResizablePanel>
      <ResizableHandle withHandle />
      <ResizablePanel defaultSize="50%">
        <div className="flex h-full items-center justify-center p-6">
          <span className="font-semibold">Panel Two</span>
        </div>
      </ResizablePanel>
    </ResizablePanelGroup>
  ),
};

/** Drags the handle left, so Panel Two takes most of the width, then back a little. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 5500 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    const handle = canvas.getByRole("separator");
    const group = canvasElement.querySelector('[data-slot="resizable"]');
    const first = canvasElement.querySelector('[data-slot="resizable-panel"]');
    if (!group || !first) throw new Error("No panel group");
    const width = (): number => first.getBoundingClientRect().width / group.getBoundingClientRect().width;
    await demo.drag(handle, { element: group, x: 0.25 });
    await demo.drag(handle, { element: group, x: 0.35 });
    await expect(width()).toBeGreaterThan(0.3);
    await expect(width()).toBeLessThan(0.4);
  }),
  render: Default.render,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
