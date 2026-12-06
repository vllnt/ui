import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import * as React from "react";

import { withWrapper } from "../../../../.storybook/decorators";
import { demoPlay } from "../../../../.storybook/demo";

import { ViewportBookmarks } from "./viewport-bookmarks";

const noop = (): void => undefined;

const meta = {
  args: {
    activeId: "incidents",
    bookmarks: [
      { color: "#5b8def", id: "home", label: "Home base" },
      { color: "#10b981", detail: "1.4× zoom", id: "drilldown", label: "Drill-down" },
      { color: "#ef4444", detail: "5 open", id: "incidents", label: "Incidents" },
      { color: "#f59e0b", id: "watchtower", label: "Watch tower" },
    ],
    onSelect: noop,
  },
  component: ViewportBookmarks,
  decorators: [withWrapper("w-64")],
  title: "Canvas/ViewportBookmarks",
} satisfies Meta<typeof ViewportBookmarks>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Empty: Story = { args: { bookmarks: [] } };
export const NoActive: Story = { args: { activeId: undefined } };
export const ReadOnly: Story = { args: { onSelect: undefined } };

function BookmarkJumps(props: React.ComponentProps<typeof ViewportBookmarks>) {
  const [activeId, setActiveId] = React.useState(props.activeId);
  const active = props.bookmarks.find((bookmark) => bookmark.id === activeId);
  return (
    <div className="flex flex-col gap-2">
      <ViewportBookmarks {...props} activeId={activeId} onSelect={setActiveId} />
      <p className="px-2 text-xs text-muted-foreground">
        Viewport: {active?.label ?? "free"}
      </p>
    </div>
  );
}

/**
 * Jumps to Home base, then to Drill-down; the pressed bookmark follows. It
 * ends on Drill-down.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 5000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const home = canvas.getByRole("button", { name: /Home base/ });
    await demo.click(home);
    await expect(home).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.getByText("Viewport: Home base")).toBeVisible();
    const drill = canvas.getByRole("button", { name: /Drill-down/ });
    await demo.click(drill);
    await expect(drill).toHaveAttribute("aria-pressed", "true");
    await expect(home).toHaveAttribute("aria-pressed", "false");
    await expect(canvas.getByText("Viewport: Drill-down")).toBeVisible();
  }),
  render: (args) => <BookmarkJumps {...args} />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
