import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import * as React from "react";

import { withWrapper } from "../../../../.storybook/decorators";
import { demoPlay } from "../../../../.storybook/demo";

import {
  type RoutingAssignment,
  RoutingAssignmentPanel,
} from "./routing-assignment-panel";

const noop = (): void => undefined;

const meta = {
  args: {
    assignments: [
      {
        agent: "researcher",
        id: "1",
        load: 0.82,
        onActivate: noop,
        role: "primary",
      },
      {
        agent: "researcher-mini",
        id: "2",
        load: 0.04,
        onActivate: noop,
        role: "fallback",
      },
      { agent: "shadow-eval", id: "3", onActivate: noop, role: "shadow" },
    ],
  },
  component: RoutingAssignmentPanel,
  decorators: [withWrapper("w-72")],
  title: "Canvas/RoutingAssignmentPanel",
} satisfies Meta<typeof RoutingAssignmentPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Empty: Story = { args: { assignments: [] } };

export const PrimaryOnly: Story = {
  args: {
    assignments: [
      { agent: "researcher", id: "1", load: 0.42, role: "primary" },
    ],
  },
};

export const NonInteractive: Story = {
  args: {
    assignments: [
      { agent: "researcher", id: "1", load: 0.82, role: "primary" },
      { agent: "researcher-mini", id: "2", load: 0.04, role: "fallback" },
    ],
  },
};

const DEMO_ASSIGNMENTS: RoutingAssignment[] = [
  { agent: "researcher", id: "1", load: 0.82, role: "primary" },
  { agent: "researcher-mini", id: "2", load: 0.04, role: "fallback" },
  { agent: "shadow-eval", id: "3", role: "shadow" },
];

function PromoteOnClick() {
  const [assignments, setAssignments] = React.useState(DEMO_ASSIGNMENTS);
  const promote = (id: string) => {
    setAssignments((previous) => {
      const target = previous.find((assignment) => assignment.id === id);
      if (!target || target.role === "primary") return previous;
      return previous.map((assignment) => {
        if (assignment.id === id) return { ...assignment, role: "primary" };
        if (assignment.role === "primary") return { ...assignment, role: target.role };
        return assignment;
      });
    });
  };
  return (
    <RoutingAssignmentPanel
      assignments={assignments.map((assignment) => ({
        ...assignment,
        onActivate: () => {
          promote(assignment.id);
        },
      }))}
    />
  );
}

/**
 * Promotes the fallback agent to primary (the primary takes its place),
 * then promotes the shadow agent. It ends with shadow-eval as primary.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 5000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const mini = canvas.getByRole("button", { name: /researcher-mini/ });
    await demo.click(mini);
    await expect(within(mini).getByText("Primary")).toBeVisible();
    const shadow = canvas.getByRole("button", { name: /shadow-eval/ });
    await demo.click(shadow);
    await expect(within(shadow).getByText("Primary")).toBeVisible();
    await expect(within(mini).getByText("Shadow")).toBeVisible();
    await expect(
      within(canvas.getByRole("button", { name: /^researcher / })).getByText("Fallback"),
    ).toBeVisible();
  }),
  render: () => <PromoteOnClick />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
