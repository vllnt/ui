import type { ComponentProps } from "react";
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor, within } from "storybook/test";

import { demoPlay, entered } from "../../../../.storybook/demo";
import { Button } from "../../atoms/button/button";

import { ShareDialog } from "./share-dialog";

const DEMO_SHARE_URL = "https://example.com/guides/design-tokens";

const DEMO_PLATFORMS = [
  {
    buildUrl: (pageUrl: string) =>
      `https://example.com/share/feed?url=${encodeURIComponent(pageUrl)}`,
    key: "feed",
    label: "Feed",
  },
  {
    buildUrl: (pageUrl: string) =>
      `https://example.com/share/notes?url=${encodeURIComponent(pageUrl)}`,
    key: "notes",
    label: "Notes",
  },
];

const meta = {
  args: {
    platforms: [{
        buildUrl: (pageUrl) => `https://example.com/share?url=${encodeURIComponent(pageUrl)}`,
        key: "key",
        label: "Label",
      }],
  },
  component: ShareDialog,
  title: "Utility/ShareDialog",
} satisfies Meta<typeof ShareDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

function ShareDialogDemo(args: ComponentProps<typeof ShareDialog>) {
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);

  return (
    <div className="grid gap-3">
      <Button
        className="w-fit"
        onClick={() => {
          setOpen(true);
        }}
      >
        Share guide
      </Button>
      <p className="text-sm text-muted-foreground" role="status">
        {copied ? "Link copied to clipboard." : "Ready to share."}
      </p>
      <ShareDialog
        {...args}
        buildCopyUrl={() => DEMO_SHARE_URL}
        description="Copy the guide link or choose a channel."
        onCopy={() => {
          setCopied(true);
        }}
        onOpenChange={setOpen}
        open={open}
        platforms={DEMO_PLATFORMS}
        title="Share guide"
      />
    </div>
  );
}

/** Opens the share dialog, copies the page link, and closes back to confirmation. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6100 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await demo.click(canvas.getByRole("button", { name: "Share guide" }));
    const dialog = await entered(
      await page.findByRole("dialog", { name: "Share guide" }),
    );
    const copyButton = within(dialog).getByRole("button", {
      name: "Copy link",
    });
    const writeText = fn().mockResolvedValue(undefined);
    // Only the scripted click needs to work without clipboard permission.
    const stubClipboard = (event: MouseEvent): void => {
      if (event.isTrusted) return;
      const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText },
      });
      queueMicrotask(() => {
        if (original) Object.defineProperty(navigator, "clipboard", original);
        else Reflect.deleteProperty(navigator, "clipboard");
      });
    };
    copyButton.addEventListener("click", stubClipboard, true);
    try {
      await demo.click(copyButton);
      await expect(writeText).toHaveBeenCalledWith(
        `${canvasElement.ownerDocument.title} - ${DEMO_SHARE_URL}`,
      );
      await expect(
        await within(dialog).findByRole("button", { name: "Copied!" }),
      ).toBeVisible();
    } finally {
      copyButton.removeEventListener("click", stubClipboard, true);
    }
    await demo.click(within(dialog).getByRole("button", { name: "Close" }));
    await waitFor(() =>
      expect(page.queryByRole("dialog", { name: "Share guide" })).toBeNull(),
    );
    await expect(canvas.getByRole("status")).toHaveTextContent(
      "Link copied to clipboard.",
    );
  }),
  render: (args) => <ShareDialogDemo {...args} />,
  // The scripted interaction opens the dialog and copies the link during captures.
  tags: ["demo", "visual-skip"],
};
