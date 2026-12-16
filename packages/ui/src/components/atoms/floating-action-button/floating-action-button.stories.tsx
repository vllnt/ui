// manual
import { useState } from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { Plus } from "lucide-react";

import { demoPlay } from "../../../../.storybook/demo";

import { FloatingActionButton } from "./floating-action-button";

const meta = {
  args: {
    "aria-label": "Create item",
    children: <Plus aria-hidden="true" className="size-5" />,
    onClick: () => {},
  },
  component: FloatingActionButton,
  title: "Utility/FloatingActionButton",
} satisfies Meta<typeof FloatingActionButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Both a tap and Space activate the floating action. */
export const Activate: Story = {
  args: { onClick: fn() },
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Create item" });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(args.onClick).toHaveBeenCalledTimes(1);
    await userEvent.click(button);
    await expect(args.onClick).toHaveBeenCalledTimes(2);
  },
  tags: ["visual-skip"],
};

function DraftQueue() {
  const [drafts, setDrafts] = useState(0);

  return (
    <>
      <p className="p-4" role="status">
        Drafts: {drafts}
      </p>
      <FloatingActionButton
        aria-label="Create draft"
        onClick={() => setDrafts((count) => count + 1)}
        position="bottom-left"
      >
        <Plus aria-hidden="true" className="size-4" />
      </FloatingActionButton>
    </>
  );
}

/** Add drafts using the floating action. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 4400 } },
  play: demoPlay(async (demo, { canvas }) => {
    const create = canvas.getByRole("button", { name: "Create draft" });
    await demo.click(create);
    await expect(canvas.getByText("Drafts: 1")).toBeVisible();
    await demo.click(create);
    await expect(canvas.getByText("Drafts: 2")).toBeVisible();
  }),
  render: () => <DraftQueue />,
  tags: ["demo", "visual-skip"],
};
