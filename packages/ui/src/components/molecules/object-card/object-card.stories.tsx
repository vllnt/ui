import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";

import { pressStoryKey } from "../../../../.storybook/story-keyboard";
import { AnchorPort } from "../../atoms/anchor-port/anchor-port";
import { ObjectCard } from "./object-card";

const meta = {
  args: {
    actions: [{ label: "Open" }, { label: "Inspect" }],
    title: "Orchestration agent",
  },
  component: ObjectCard,
  render: ({ actions }) => (
    <ObjectCard
      actions={actions}
      footer="Latest output stabilized 2m ago"
      kind="Agent"
      metrics={[
        { label: "Runs", value: "24 today" },
        { label: "Queue", value: "3 pending" },
        { label: "Latency", value: "1.2s p95" },
        { label: "Policy", value: "Safe mode" },
      ]}
      ports={<AnchorPort aria-label="Output port" state="active" />}
      state="running"
      summary="Durable runtime object tracking prompts, tools, handoffs, and artifact outputs."
      title="Orchestration agent"
    />
  ),
  title: "Canvas/ObjectCard",
} satisfies Meta<typeof ObjectCard>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

const onOpen = fn();

export const OpenAction: Story = {
  args: { actions: [{ label: "Open", onClick: onOpen }, { label: "Inspect" }] },
  play: async ({ canvas, userEvent }) => {
    const open = canvas.getByRole("button", { name: "Open" });

    await pressStoryKey(userEvent, "Tab");
    await expect(open).toHaveFocus();
    await pressStoryKey(userEvent, "Enter");
    await expect(onOpen).toHaveBeenCalledOnce();

    await userEvent.click(open);
    await expect(onOpen).toHaveBeenCalledTimes(2);
  },
  // The play moves focus and the pointer while Visual Diff would capture it.
  tags: ["visual-skip"],
};
