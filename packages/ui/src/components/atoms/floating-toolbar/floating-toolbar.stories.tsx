import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import * as React from "react";

import { withWrapper } from "../../../../.storybook/decorators";
import { demoPlay } from "../../../../.storybook/demo";

import {
  type FloatingToolbarAction,
  FloatingToolbar,
} from "./floating-toolbar";

const noop = (): void => undefined;

const ACTIONS: FloatingToolbarAction[] = [
  { id: "rename", label: "Rename", onActivate: noop, variant: "primary" },
  { id: "duplicate", label: "Duplicate", onActivate: noop },
  { id: "share", label: "Share", onActivate: noop },
  { id: "delete", label: "Delete", onActivate: noop, variant: "destructive" },
];

const meta = {
  args: {
    actions: ACTIONS,
    x: 120,
    y: 120,
  },
  component: FloatingToolbar,
  decorators: [withWrapper("relative h-[180px] w-[480px] rounded-2xl border bg-muted/30")],
  title: "Canvas/FloatingToolbar",
} satisfies Meta<typeof FloatingToolbar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Disabled: Story = {
  args: {
    actions: ACTIONS.map((action) =>
      action.id === "share" ? { ...action, disabled: true } : action,
    ),
  },
};

export const Compact: Story = { args: { actions: ACTIONS.slice(0, 2) } };

function SelectionActions() {
  const [last, setLast] = React.useState<React.ReactNode>("none");
  const actions = ACTIONS.map((action) => ({
    ...action,
    onActivate: () => {
      setLast(action.label);
    },
  }));
  return (
    <>
      <FloatingToolbar actions={actions} x={24} y={24} />
      <p className="absolute bottom-3 left-6 text-sm text-muted-foreground">
        Last action: {last}
      </p>
    </>
  );
}

/**
 * Runs Duplicate, Share and Rename on the selection; each reports below the
 * toolbar. It ends on Rename.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6000 } },
  play: demoPlay(async (demo, { canvas }) => {
    for (const label of ["Duplicate", "Share", "Rename"]) {
      await demo.click(canvas.getByRole("button", { name: label }));
      await expect(canvas.getByText(`Last action: ${label}`)).toBeVisible();
    }
    await expect(canvas.getByRole("toolbar")).toBeVisible();
  }),
  render: () => <SelectionActions />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
