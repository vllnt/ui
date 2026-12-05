// manual
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { demoPlay, entered } from "../../../../.storybook/demo";

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./dialog";

const meta = {
  component: Dialog,
  parameters: {
    layout: "centered",
  },
  title: "Overlay/Dialog",
} satisfies Meta<typeof Dialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <Dialog>
      <DialogTrigger asChild>
        <button
          className="rounded bg-primary px-4 py-2 text-primary-foreground"
          type="button"
        >
          Open Dialog
        </button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Dialog Title</DialogTitle>
          <DialogDescription>
            This is a description of the dialog content. It provides context for
            the action.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <button
              className="rounded bg-secondary px-4 py-2 text-secondary-foreground"
              type="button"
            >
              Cancel
            </button>
          </DialogClose>
          <button
            className="rounded bg-primary px-4 py-2 text-primary-foreground"
            type="button"
          >
            Confirm
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
};

/** `overlay="none"` draws no veil: the page stays fully visible behind the dialog, which is still modal. */
export const NoOverlay: Story = {
  render: () => (
    <Dialog>
      <DialogTrigger asChild>
        <button
          className="rounded bg-primary px-4 py-2 text-primary-foreground"
          type="button"
        >
          Open Dialog Without Overlay
        </button>
      </DialogTrigger>
      <DialogContent overlay="none">
        <DialogHeader>
          <DialogTitle>No overlay</DialogTitle>
          <DialogDescription>
            The page behind is not dimmed or blurred. Focus is still trapped and
            Escape still closes the dialog.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <button
              className="rounded bg-secondary px-4 py-2 text-secondary-foreground"
              type="button"
            >
              Close
            </button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
};

/**
 * Opens the dialog and points at its actions. It ends open.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6000 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await demo.click(canvas.getByRole("button", { name: "Open Dialog" }));
    const dialog = await entered(
      await page.findByRole("dialog", { name: "Dialog Title" }),
    );
    await demo.hover(within(dialog).getByRole("button", { name: "Cancel" }));
    await demo.hover(within(dialog).getByRole("button", { name: "Confirm" }));
    await expect(dialog).toBeVisible();
  }),
  render: Default.render,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
