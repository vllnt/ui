import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { SidebarToggle } from "./sidebar-toggle";

const meta = {
  args: {
    onToggle: () => {},
    open: false,
  },
  component: SidebarToggle,
  title: "Navigation/SidebarToggle",
} satisfies Meta<typeof SidebarToggle>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Opens, closes and reopens a workspace sidebar at either breakpoint. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 5600 } },
  play: demoPlay(async (demo, { canvas }) => {
    const toggle = () =>
      canvas.getByRole("button", {
        name: /^(open menu|close menu|toggle sidebar)$/i,
      });
    const sidebar = () =>
      canvas.queryByRole("complementary", { name: "Notebook" });
    await expect(sidebar()).not.toBeInTheDocument();
    await demo.click(toggle());
    await expect(sidebar()).toBeVisible();
    await demo.click(toggle());
    await expect(sidebar()).not.toBeInTheDocument();
    await demo.click(toggle());
    await expect(sidebar()).toBeVisible();
  }),
  render: function Render() {
    const [open, setOpen] = useState(false);
    return (
      <div className="w-72 max-w-full overflow-hidden rounded-lg border border-border">
        <div className="flex items-center gap-2 border-b border-border p-2">
          <SidebarToggle
            open={open}
            onToggle={() => setOpen((value) => !value)}
          />
          <p className="text-sm font-semibold">Project notes</p>
        </div>
        <div className="flex min-h-24 text-sm">
          {open ? (
            <aside
              aria-label="Notebook"
              className="border-r border-border bg-muted p-3"
            >
              <ul className="space-y-1">
                <li>Drafts</li>
                <li>Archive</li>
              </ul>
            </aside>
          ) : null}
          <p className="p-3">Meeting notes</p>
        </div>
      </div>
    );
  },
  tags: ["demo", "visual-skip"],
};
