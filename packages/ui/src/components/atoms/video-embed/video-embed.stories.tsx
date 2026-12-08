import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { isStoryGate } from "../../../../.storybook/motion-play";
import { pressStoryKey } from "../../../../.storybook/story-keyboard";
import { contrast } from "../../../lib/__tests__/contrast";

import { VideoEmbed } from "./video-embed";

const meta = {
  args: {
    src: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    title: "Tutorial Video",
  },
  argTypes: {
    aspectRatio: {
      control: "select",
      options: ["1/1", "4/3", "16/9"],
    },
    type: {
      control: "select",
      options: ["custom", "vimeo", "youtube"],
    },
  },
  component: VideoEmbed,
  title: "Content/VideoEmbed",
} satisfies Meta<typeof VideoEmbed>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

function playerRingContrast(wrapper: HTMLElement): number {
  const shadow = getComputedStyle(wrapper).boxShadow;
  const ringColor = /(\w+\([^()]*\)) 0px 0px 0px 2px(?:,|$)/.exec(shadow)?.[1];
  if (!ringColor) return 1;

  const pixel = document.createElement("canvas");
  pixel.width = pixel.height = 1;
  const context = pixel.getContext("2d")!;
  context.fillStyle = getComputedStyle(document.body).backgroundColor;
  context.fillRect(0, 0, 1, 1);
  const backdrop = Array.from(context.getImageData(0, 0, 1, 1).data);
  context.fillStyle = ringColor;
  context.fillRect(0, 0, 1, 1);
  return contrast(backdrop, Array.from(context.getImageData(0, 0, 1, 1).data));
}

export const KeyboardPlayerFocus: Story = {
  args: {
    // The fragment absorbs VideoEmbed's autoplay suffix without a request.
    src: "data:text/html,%3Ctitle%3EBlank%20player%3C%2Ftitle%3E#",
    title: "Local video",
    type: "custom",
  },
  parameters: {
    a11y: {
      focus: {
        reason:
          "The generic focus check samples blur synchronously. This play checks the iframe wrapper ring after trusted Tab and waits for it to clear.",
      },
    },
  },
  play: async ({ args, canvas, userEvent }) => {
    const play = canvas.getByRole("button", {
      name: args.playLabel ?? `Play video: ${args.title}`,
    });
    await expect(canvas.queryByTitle(args.title)).not.toBeInTheDocument();
    await userEvent.click(play);
    const player = await canvas.findByTitle(args.title);
    await expect(play).not.toBeInTheDocument();
    await expect(player.tagName).toBe("IFRAME");
    await expect(player).not.toHaveFocus();

    // A synthetic Tab cannot enter the player document.
    if (!isStoryGate()) return;
    const previous = canvas.getByRole("button", { name: "Previous control" });
    const wrapper = player.parentElement!;
    previous.focus();
    await expect(previous).toHaveFocus();
    await expect(getComputedStyle(wrapper).boxShadow).toBe("none");

    await pressStoryKey(userEvent, "Tab");
    await expect(player).toHaveFocus();
    await waitFor(() =>
      expect(
        playerRingContrast(wrapper),
        "Player wrapper focus ring contrast",
      ).toBeGreaterThanOrEqual(3),
    );

    previous.focus();
    await waitFor(() =>
      expect(getComputedStyle(wrapper).boxShadow).toBe("none"),
    );
  },
  render: (args) => (
    <>
      <button type="button">Previous control</button>
      <VideoEmbed {...args} />
    </>
  ),
  // The play function swaps the poster for the player after render.
  tags: ["visual-skip"],
};
