// manual
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { demoPlay, entered } from "../../../../.storybook/demo";

import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "./drawer";

const meta = {
  args: {
    children: (
      <>
        <DrawerTrigger className="rounded-md border px-4 py-2 text-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Open Drawer
        </DrawerTrigger>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Move goal</DrawerTitle>
            <DrawerDescription>Set your daily activity goal.</DrawerDescription>
          </DrawerHeader>
          <p className="px-4 text-4xl font-semibold tabular-nums">350 kcal</p>
          <DrawerFooter>
            <button
              className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground"
              type="button"
            >
              Save goal
            </button>
            <DrawerClose className="rounded-md border px-4 py-2 text-sm">
              Cancel
            </DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </>
    ),
  },
  component: Drawer,
  parameters: {
    layout: "centered",
  },
  title: "Overlay/Drawer",
} satisfies Meta<typeof Drawer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/**
 * Opens the drawer and points at its actions. It ends open.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6000 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await demo.click(canvas.getByRole("button", { name: "Open Drawer" }));
    const drawer = await entered(
      await page.findByRole("dialog", { name: "Move goal" }),
    );
    await demo.hover(within(drawer).getByRole("button", { name: "Cancel" }));
    await demo.hover(within(drawer).getByRole("button", { name: "Save goal" }));
    await expect(drawer).toBeVisible();
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
