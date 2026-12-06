import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { AIToolCallDisplay } from "./ai-tool-call-display";

const meta = {
  args: {
    description: "Gathered logs from the latest deployment run.",
    duration: "1.2s",
    input: '{"service":"registry","window":"15m"}',
    output: '{"errors":0,"warnings":2}',
    toolName: "logs.fetch",
  },
  component: AIToolCallDisplay,
  title: "AI/ToolCallDisplay",
} satisfies Meta<typeof AIToolCallDisplay>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const ErrorState: Story = {
  args: {
    output: "Command failed: authentication token expired.",
    status: "error",
  },
};

/**
 * A finished call starts with its payloads folded. Opens the tool input, then
 * the tool output, and folds the input again. It ends with only the output
 * open.
 */
export const Demo: Story = {
  args: { status: "complete" },
  parameters: { demo: { durationMs: 5000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const [input, output] = canvas.getAllByRole("group");
    if (!input || !output) throw new Error("Expected input and output groups");
    await expect(input).not.toHaveAttribute("open");
    await expect(output).not.toHaveAttribute("open");
    await demo.click(within(input).getByText("Tool input"));
    await expect(input).toHaveAttribute("open");
    await expect(within(input).getByText(/"service":"registry"/)).toBeVisible();
    await demo.click(within(output).getByText("Tool output"));
    await expect(output).toHaveAttribute("open");
    await expect(within(output).getByText(/"warnings":2/)).toBeVisible();
    await demo.click(within(input).getByText("Tool input"));
    await expect(input).not.toHaveAttribute("open");
    await expect(output).toHaveAttribute("open");
  }),
  render: (args) => (
    <div className="w-96">
      <AIToolCallDisplay {...args} />
    </div>
  ),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
