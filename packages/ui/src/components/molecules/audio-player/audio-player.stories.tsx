import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { AudioPlayer } from "./audio-player";

const sample = new URL("./test-assets/silence.wav", import.meta.url).href;

const meta = {
  args: { src: sample },
  component: AudioPlayer,
  title: "Content/AudioPlayer",
} satisfies Meta<typeof AudioPlayer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithTranscript: Story = {
  args: { transcript: "This example audio contains two seconds of silence." },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Show transcript" }),
    );
    await expect(
      canvas.getByRole("button", { name: "Hide transcript" }),
    ).toHaveAttribute("aria-expanded", "true");
    await expect(
      canvas.getByText("This example audio contains two seconds of silence."),
    ).toBeVisible();
  },
};

export const SourceError: Story = {
  args: { src: "data:audio/wav,invalid" },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByText(
        "Audio could not be loaded. Check the audio source.",
      ),
    ).toBeVisible();
  },
};
