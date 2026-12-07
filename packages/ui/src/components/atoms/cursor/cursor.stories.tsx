import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { Cursor } from "./cursor";

const meta = {
  component: Cursor,
  decorators: [
    (Story) => (
      <div className="relative flex h-64 w-96 items-center justify-center rounded-xl border bg-card text-sm text-muted-foreground">
        Move the pointer across the canvas.
        <Story />
      </div>
    ),
  ],
  title: "Effects/Cursor",
} satisfies Meta<typeof Cursor>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Large: Story = { args: { size: 40 } };

/** The follower tracks pointer movement, including under reduced motion. */
export const FollowPointer: Story = {
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  play: async ({ canvas, userEvent }) => {
    const follower = canvas.getByTestId("pointer-follower");
    const area = canvas.getByText("Move the pointer across the canvas.");
    const bounds = area.getBoundingClientRect();
    const x = Math.round(bounds.left + bounds.width / 2);
    const y = Math.round(bounds.top + bounds.height / 2);

    await expect(follower).not.toBeVisible();
    await userEvent.pointer({
      coords: { clientX: x, clientY: y },
      target: area,
    });
    await waitFor(() => expect(follower).toBeVisible());
    await waitFor(() =>
      expect(follower.style.transform).toBe(
        `translate(${x}px, ${y}px) translate(-50%, -50%)`,
      ),
    );

    await userEvent.pointer({
      coords: { clientX: x + 20, clientY: y + 10 },
      target: area,
    });
    await waitFor(() =>
      expect(follower.style.transform).toBe(
        `translate(${x + 20}px, ${y + 10}px) translate(-50%, -50%)`,
      ),
    );
  },
  render: (args) => <Cursor {...args} data-testid="pointer-follower" />,
  // The play moves the follower while Visual Diff would capture it.
  tags: ["visual-skip"],
};
