import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { CopyButton } from "./copy-button";

const meta = {
  args: {
    value: "EXAMPLE_API_KEY",
    variant: "icon",
  },
  argTypes: {
    variant: {
      control: "select",
      options: ["icon", "inline", "button"],
    },
  },
  component: CopyButton,
  title: "Core/CopyButton",
} satisfies Meta<typeof CopyButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Inline: Story = {
  args: {
    value: "usr_42",
    variant: "inline",
  },
  render: (args) => (
    <span className="inline-flex items-center gap-1 text-sm">
      User ID: usr_42 <CopyButton {...args} />
    </span>
  ),
};

export const ButtonVariant: Story = {
  args: {
    label: "Copy link",
    value: "https://ui.vllnt.com",
    variant: "button",
  },
};

export const CustomLabels: Story = {
  args: {
    copiedLabel: "Got it!",
    label: "Copy API key",
    value: "EXAMPLE_API_KEY",
    variant: "button",
  },
};

/** Copies a reference number and shows the button's confirmation. */
export const Demo: Story = {
  args: {
    label: "Copy reference",
    showTooltip: false,
    // Keep the confirmation on screen until the runner remounts the story.
    timeout: 2_147_483_647,
    value: "ORD-2048",
    variant: "button",
  },
  parameters: { demo: { durationMs: 4000 } },
  play: demoPlay(async (demo, { args, canvas }) => {
    const button = canvas.getByRole("button", { name: "Copy reference" });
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
    button.addEventListener("click", stubClipboard, true);
    try {
      await demo.click(button);
      await expect(writeText).toHaveBeenCalledWith(args.value);
      await expect(
        await canvas.findByRole("button", { name: "Copied!" }),
      ).toBeVisible();
    } finally {
      button.removeEventListener("click", stubClipboard, true);
    }
  }),
  render: (args) => (
    <div className="flex flex-wrap items-center gap-3">
      <code className="font-mono text-sm">{args.value}</code>
      <CopyButton {...args} />
    </div>
  ),
  tags: ["demo", "visual-skip"],
};
