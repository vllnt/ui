import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import * as React from "react";

import { withWrapper } from "../../../../.storybook/decorators";
import { demoPlay } from "../../../../.storybook/demo";

import { RelationshipInspector } from "./relationship-inspector";

const noop = (): void => undefined;

const meta = {
  args: {
    edges: [
      {
        direction: "inbound",
        id: "1",
        onActivate: noop,
        relation: "spawned-by",
        target: "run-2025-04-15",
        targetSublabel: "claude-3.7",
      },
      {
        direction: "outbound",
        id: "2",
        onActivate: noop,
        relation: "emits",
        target: "summary.md",
        targetSublabel: "1.2 KB",
      },
      {
        direction: "outbound",
        id: "3",
        onActivate: noop,
        relation: "calls",
        target: "ranker",
      },
    ],
  },
  component: RelationshipInspector,
  decorators: [withWrapper("w-72")],
  title: "Canvas/RelationshipInspector",
} satisfies Meta<typeof RelationshipInspector>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Empty: Story = { args: { edges: [] } };

export const InboundOnly: Story = {
  args: {
    edges: [
      {
        direction: "inbound",
        id: "1",
        relation: "spawned-by",
        target: "research-orchestrator",
      },
    ],
  },
};

export const NonInteractive: Story = {
  args: {
    edges: [
      {
        direction: "inbound",
        id: "1",
        relation: "spawned-by",
        target: "research-2025",
      },
      {
        direction: "outbound",
        id: "2",
        relation: "emits",
        target: "summary.md",
      },
    ],
  },
};

function FocusOnClick(props: React.ComponentProps<typeof RelationshipInspector>) {
  const [focused, setFocused] = React.useState<React.ReactNode>();
  return (
    <div className="flex flex-col gap-2">
      <RelationshipInspector
        {...props}
        edges={props.edges.map((edge) => ({
          ...edge,
          onActivate: () => {
            setFocused(edge.target);
          },
        }))}
      />
      <p className="text-xs text-muted-foreground">
        {focused ? `Focused: ${focused}` : "Nothing focused"}
      </p>
    </div>
  );
}

/**
 * Follows the outbound edge to summary.md, then the call to the ranker. It
 * ends focused on the ranker.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 5000 } },
  play: demoPlay(async (demo, { canvas }) => {
    await demo.click(canvas.getByRole("button", { name: /summary\.md/ }));
    await expect(canvas.getByText("Focused: summary.md")).toBeVisible();
    await demo.click(canvas.getByRole("button", { name: /ranker/ }));
    await expect(canvas.getByText("Focused: ranker")).toBeVisible();
  }),
  render: (args) => <FocusOnClick {...args} />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
