import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor, within } from "storybook/test";
import * as React from "react";

import { demoPlay, entered } from "../../../../.storybook/demo";

import { KeyboardShortcutsHelp } from "./keyboard-shortcuts-help";

const headingTagOptions = ["h1", "h2", "h3", "h4", "h5", "h6"] as const;

const meta = {
  args: {
    isOpen: true,
    onClose: () => {},
    shortcuts: [
      { description: "Go to next section", keys: ["ArrowRight"] },
      { description: "Go to previous section", keys: ["ArrowLeft"] },
      { description: "Toggle completion", keys: ["Space"] },
    ],
  },
  argTypes: {
    as: {
      control: "select",
      description: "Override the rendered heading tag.",
      options: headingTagOptions,
    },
  },
  component: KeyboardShortcutsHelp,
  title: "Learning/KeyboardShortcutsHelp",
} satisfies Meta<typeof KeyboardShortcutsHelp>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const HeadingOverride: Story = { args: { as: "h2" } };

function ShortcutsTrigger() {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <button
        className="rounded-md border px-3 py-1.5 text-sm hover:bg-accent"
        onClick={() => {
          setOpen(true);
        }}
        type="button"
      >
        Keyboard shortcuts
      </button>
      <KeyboardShortcutsHelp
        onOpenChange={setOpen}
        open={open}
        shortcuts={[
          { description: "Go to next section", keys: ["→"] },
          { description: "Go to previous section", keys: ["←"] },
          { description: "Toggle completion", keys: ["Space"] },
          { description: "Open search", keys: ["Ctrl", "K"] },
        ]}
      />
    </>
  );
}

/**
 * Opens the shortcuts help, closes it and opens it again. It ends with the
 * help open.
 */
export const Demo: Story = {
  args: { shortcuts: [] },
  parameters: { demo: { durationMs: 6500 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const trigger = canvas.getByRole("button", { name: "Keyboard shortcuts" });
    await demo.click(trigger);
    const help = await entered(
      await page.findByRole("dialog", { name: "Keyboard Shortcuts" }),
    );
    // The SDK mounts the dialog before Chromium starts its enter animation.
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    await entered(help);
    await expect(within(help).getByText("Open search")).toBeVisible();
    await demo.wait(900);
    await demo.click(within(help).getByRole("button", { name: "Close shortcuts help" }));
    await waitFor(() => expect(page.queryByRole("dialog")).toBeNull());
    await demo.click(trigger);
    await expect(
      await entered(await page.findByRole("dialog", { name: "Keyboard Shortcuts" })),
    ).toBeVisible();
  }),
  render: () => <ShortcutsTrigger />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
