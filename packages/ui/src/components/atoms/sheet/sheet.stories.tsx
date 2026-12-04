// manual
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor, within } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "./sheet";

const meta = {
  component: Sheet,
  parameters: {
    layout: "centered",
  },
  title: "Overlay/Sheet",
} satisfies Meta<typeof Sheet>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <Sheet>
      <SheetTrigger asChild>
        <button
          className="rounded bg-primary px-4 py-2 text-primary-foreground"
          type="button"
        >
          Open Sheet
        </button>
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Sheet Title</SheetTitle>
          <SheetDescription>
            Sheet description with contextual information.
          </SheetDescription>
        </SheetHeader>
        <div className="py-4">Sheet body content goes here.</div>
      </SheetContent>
    </Sheet>
  ),
};

/**
 * Animated demo for the docs site (`globals=demo:true`); without that global
 * it runs at full speed as an interaction test. It opens the sheet and closes
 * it again.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6000 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const trigger = canvas.getByRole("button", { name: "Open Sheet" });
    await demo.click(trigger);
    const sheet = await page.findByRole("dialog", { name: "Sheet Title" });
    await expect(sheet).toBeVisible();
    await demo.wait(1200);
    await demo.click(within(sheet).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(page.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());
  }),
  render: Default.render,
  // Plays on load; Default covers the same sheet in the visual diff.
  tags: ["demo", "visual-skip"],
};

export const Left: Story = {
  render: () => (
    <Sheet>
      <SheetTrigger asChild>
        <button
          className="rounded bg-primary px-4 py-2 text-primary-foreground"
          type="button"
        >
          Open Left
        </button>
      </SheetTrigger>
      <SheetContent side="left">
        <SheetHeader>
          <SheetTitle>Navigation</SheetTitle>
          <SheetDescription>Left-side navigation panel.</SheetDescription>
        </SheetHeader>
      </SheetContent>
    </Sheet>
  ),
};

export const CustomCloseLabel: Story = {
  render: () => (
    <Sheet>
      <SheetTrigger asChild>
        <button
          className="rounded bg-primary px-4 py-2 text-primary-foreground"
          type="button"
        >
          Ouvrir
        </button>
      </SheetTrigger>
      <SheetContent labels={{ close: "Fermer" }}>
        <SheetHeader>
          <SheetTitle>Panneau</SheetTitle>
          <SheetDescription>
            The close button is announced as "Fermer".
          </SheetDescription>
        </SheetHeader>
      </SheetContent>
    </Sheet>
  ),
};

export const Bottom: Story = {
  render: () => (
    <Sheet>
      <SheetTrigger asChild>
        <button
          className="rounded bg-primary px-4 py-2 text-primary-foreground"
          type="button"
        >
          Open Bottom
        </button>
      </SheetTrigger>
      <SheetContent side="bottom">
        <SheetHeader>
          <SheetTitle>Details</SheetTitle>
          <SheetDescription>Bottom-side panel.</SheetDescription>
        </SheetHeader>
      </SheetContent>
    </Sheet>
  ),
};
