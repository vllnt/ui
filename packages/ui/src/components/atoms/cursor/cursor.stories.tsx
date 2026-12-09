import type { Decorator, Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { Cursor } from "./cursor";

const withPointerArea: Decorator = (Story) => (
  <div className="relative flex h-64 w-96 items-center justify-center rounded-xl border bg-card text-sm text-muted-foreground">
    Move the pointer across the canvas.
    <Story />
  </div>
);

const meta = {
  component: Cursor,
  title: "Effects/Cursor",
} satisfies Meta<typeof Cursor>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { decorators: [withPointerArea] };

export const Large: Story = { args: { size: 40 }, decorators: [withPointerArea] };

/** The follower tracks pointer movement, including under reduced motion. */
export const FollowPointer: Story = {
  decorators: [withPointerArea],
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

export const Demo: Story = {
  decorators: [
    (Story) => (
      <div className="relative flex h-40 w-full max-w-sm items-center justify-around rounded-xl border bg-card text-sm">
        <span>Start here</span>
        <span>Finish here</span>
        <Story />
      </div>
    ),
  ],
  parameters: { demo: { durationMs: 4400 } },
  play: demoPlay(async (demo, { canvas }) => {
    const follower = canvas.getByTestId("pointer-follower");
    for (const label of ["Start here", "Finish here"]) {
      const target = canvas.getByText(label, { exact: true });
      const { left, top, width, height } = target.getBoundingClientRect();
      await demo.hover(target);
      await waitFor(() => {
        const transform = getComputedStyle(follower).transform;
        const position = new DOMMatrixReadOnly(transform === "none" ? undefined : transform);
        const expectedX = left + width / 2 - follower.offsetWidth / 2;
        const expectedY = top + height / 2 - follower.offsetHeight / 2;
        expect(Math.abs(position.m41 - expectedX)).toBeLessThan(1);
        expect(Math.abs(position.m42 - expectedY)).toBeLessThan(1);
      });
      await expect(follower).toBeVisible();
    }
    await expect(canvas.getByText("Finish here", { exact: true })).toBeVisible();
  }),
  render: (args) => <Cursor {...args} data-testid="pointer-follower" />,
  tags: ["demo", "visual-skip"],
};
