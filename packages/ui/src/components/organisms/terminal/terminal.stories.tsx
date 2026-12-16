import { useState } from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";
import { Button } from "../../atoms/button/button";

import { Terminal, type TerminalLine } from "./terminal";

const meta = {
  args: {
    lines: [
      {
        content: "Run the command",
        type: "comment",
      },
      {
        content: "content",
        type: "command",
      },
    ],
  },
  component: Terminal,
  title: "Content/Terminal",
} satisfies Meta<typeof Terminal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    // The gate audits the rendered comment with axe in both themes.
    await expect(canvas.getByText("# Run the command")).toBeVisible();
  },
};

const DEMO_PRESETS: readonly {
  readonly id: string;
  readonly label: string;
  readonly lines: TerminalLine[];
  readonly title: string;
}[] = [
  {
    id: "install",
    label: "Install",
    lines: [
      { content: "Add the package", type: "comment" },
      { content: "pnpm add @vllnt/ui", type: "command" },
      { content: "Installed 1 package", type: "output" },
    ],
    title: "Setup",
  },
  {
    id: "build",
    label: "Build",
    lines: [
      { content: "Compile workspace packages", type: "comment" },
      { content: "pnpm build", type: "command" },
      { content: "Built 3 packages in 1.2s", type: "output" },
    ],
    title: "Build",
  },
];

function TerminalDemo() {
  const [presetId, setPresetId] = useState("install");
  const preset =
    DEMO_PRESETS.find(({ id }) => id === presetId) ?? DEMO_PRESETS[0];
  if (!preset) return null;

  return (
    <div className="mx-auto grid max-w-lg gap-2">
      <div className="flex items-center gap-2">
        {DEMO_PRESETS.map((item) => (
          <Button
            aria-pressed={item.id === preset.id}
            key={item.id}
            onClick={() => {
              setPresetId(item.id);
            }}
            size="sm"
            type="button"
            variant={item.id === preset.id ? "default" : "outline"}
          >
            {item.label}
          </Button>
        ))}
      </div>
      <Terminal lines={preset.lines} title={preset.title} />
    </div>
  );
}

/** Switches terminal commands and copies the active command. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 4800 } },
  play: demoPlay(async (demo, { canvas }) => {
    await demo.click(canvas.getByRole("button", { name: "Build" }));
    await expect(canvas.getByText("Built 3 packages in 1.2s")).toBeVisible();

    const copyButton = canvas.getByRole("button", { name: "Copy commands" });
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
      await expect(writeText).toHaveBeenCalledWith("pnpm build");
      await expect(
        await canvas.findByRole("button", { name: "Copied" }),
      ).toBeVisible();
    } finally {
      copyButton.removeEventListener("click", stubClipboard, true);
    }
  }),
  render: () => <TerminalDemo />,
  // Switching presets and copying commands mutates the story on load.
  tags: ["demo", "visual-skip"],
};
