import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import * as React from "react";

import { withWrapper } from "../../../../.storybook/decorators";
import { demoPlay } from "../../../../.storybook/demo";

import { type CommandDockAction, CommandDock } from "./command-dock";

const noop = (): void => undefined;

const meta = {
  args: {
    actions: [
      {
        glyph: "+",
        id: "summon",
        label: "Summon",
        onActivate: noop,
        tone: "primary",
      },
      {
        badge: "3",
        glyph: "✓",
        id: "review",
        label: "Review",
        onActivate: noop,
        tone: "success",
      },
      { glyph: "↻", id: "retry", label: "Retry", onActivate: noop },
      { glyph: "⏵", id: "play", label: "Play", onActivate: noop },
      {
        glyph: "⏸",
        id: "pause",
        label: "Pause",
        onActivate: noop,
        tone: "danger",
      },
    ],
    onOpenPalette: noop,
  },
  component: CommandDock,
  decorators: [withWrapper("flex items-center justify-center bg-muted/40 p-8")],
  title: "Canvas/CommandDock",
} satisfies Meta<typeof CommandDock>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const NoPalette: Story = { args: { onOpenPalette: undefined } };

export const ActionsOnly: Story = {
  args: {
    actions: [
      { glyph: "+", id: "summon", label: "Summon", onActivate: noop },
    ],
    onOpenPalette: undefined,
  },
};

export const WithBadges: Story = {
  args: {
    actions: [
      {
        badge: "•",
        glyph: "✉",
        id: "inbox",
        label: "Inbox",
        onActivate: noop,
        tone: "primary",
      },
      {
        badge: "12",
        glyph: "!",
        id: "alerts",
        label: "Alerts",
        onActivate: noop,
        tone: "danger",
      },
      {
        badge: "2",
        glyph: "✓",
        id: "review",
        label: "Review",
        onActivate: noop,
        tone: "success",
      },
    ],
  },
};

function DockWithLog() {
  const [log, setLog] = React.useState("Ready");
  const [reviewsOpen, setReviewsOpen] = React.useState(false);
  const actions: CommandDockAction[] = [
    {
      glyph: "+",
      id: "summon",
      label: "Summon",
      onActivate: () => {
        setLog("Summoned an agent");
      },
      tone: "primary",
    },
    {
      ...(reviewsOpen ? {} : { badge: "3" }),
      glyph: "✓",
      id: "review",
      label: "Review",
      onActivate: () => {
        setReviewsOpen(true);
        setLog("Opened 3 reviews");
      },
      tone: "success",
    },
    {
      glyph: "↻",
      id: "retry",
      label: "Retry",
      onActivate: () => {
        setLog("Retried the last run");
      },
    },
  ];
  return (
    <div className="flex flex-col items-center gap-3">
      <CommandDock
        actions={actions}
        onOpenPalette={() => {
          setLog("Opened the command palette");
        }}
      />
      <p className="text-sm text-muted-foreground">{log}</p>
    </div>
  );
}

/**
 * Summons an agent, opens the three pending reviews (the badge clears) and
 * opens the command palette. Each action reports below the dock.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6000 } },
  play: demoPlay(async (demo, { canvas }) => {
    await demo.click(canvas.getByRole("button", { name: "Summon" }));
    await expect(canvas.getByText("Summoned an agent")).toBeVisible();
    await demo.click(canvas.getByRole("button", { name: "Review 3" }));
    await expect(canvas.getByText("Opened 3 reviews")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Review" })).toBeVisible();
    await demo.click(canvas.getByRole("button", { name: "Open command palette" }));
    await expect(canvas.getByText("Opened the command palette")).toBeVisible();
  }),
  render: () => <DockWithLog />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
