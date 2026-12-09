import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ComponentProps, useState } from "react";
import { expect, fn } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";
import { withWrapper } from "../../../../.storybook/decorators";

import { FollowMode } from "./follow-mode";

const noop = (): void => undefined;
const withFollowCanvas = withWrapper(undefined, { height: 280, width: 480 });

const meta = {
  args: {
    children: (
      <div className="flex h-full w-full items-center justify-center bg-muted/20 text-sm text-muted-foreground">
        Followed canvas content
      </div>
    ),
    color: "blue",
    name: "Sam",
    onStop: noop,
  },
  component: FollowMode,
  title: "Canvas/FollowMode",
} satisfies Meta<typeof FollowMode>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { decorators: [withFollowCanvas] };

export const Emerald: Story = {
  args: { color: "emerald", name: "Wei" },
  decorators: [withFollowCanvas],
};
export const NoStop: Story = {
  args: { onStop: undefined },
  decorators: [withFollowCanvas],
};

/**
 * The chip names the followed participant, and its Stop button calls
 * `onStop` from the keyboard (Space) and from a click.
 */
export const StopFollowing: Story = {
  args: { onStop: fn() },
  decorators: [withFollowCanvas],
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByText("Following Sam")).toBeVisible();
    const stop = canvas.getByRole("button", { name: "Stop" });
    await userEvent.tab();
    await expect(stop).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(args.onStop).toHaveBeenCalledTimes(1);
    await userEvent.click(stop);
    await expect(args.onStop).toHaveBeenCalledTimes(2);
  },
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};

function FollowPreview(args: ComponentProps<typeof FollowMode>) {
  const [following, setFollowing] = useState(true);
  return (
    <div className="h-48 w-full max-w-xs">
      {following ? (
        <FollowMode {...args} onStop={() => setFollowing(false)} />
      ) : (
        <p role="status">Back to your canvas</p>
      )}
    </div>
  );
}

export const Demo: Story = {
  decorators: [withWrapper("p-4")],
  parameters: { demo: { durationMs: 3500 } },
  play: demoPlay(async (demo, { canvas }) => {
    await expect(canvas.getByText("Following Sam")).toBeVisible();
    await demo.click(canvas.getByRole("button", { name: "Stop" }));
    await expect(canvas.getByRole("status")).toHaveTextContent("Back to your canvas");
    await expect(canvas.queryByText("Following Sam")).not.toBeInTheDocument();
  }),
  render: (args) => <FollowPreview {...args} />,
  tags: ["demo", "visual-skip"],
};
