import type { Meta, StoryObj } from "@storybook/react-vite";

import { withWrapper } from "../../../../.storybook/decorators";

import { HoloPanel } from "./holo-panel";

const meta = {
  args: {
    children: "Rain from 14:00, clearing by evening.",
    title: "Forecast",
  },
  component: HoloPanel,
  decorators: [
    withWrapper(
      "w-full max-w-md bg-[radial-gradient(circle_at_top,oklch(var(--primary)/0.08),transparent_45%)] p-8",
    ),
  ],
  title: "Layout/HoloPanel",
} satisfies Meta<typeof HoloPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Loading: Story = {
  args: { children: "Fetching the forecast.", phase: "loading" },
};

export const Streaming: Story = {
  args: { children: "Rain from 14:00, clea", phase: "streaming" },
};

export const Ready: Story = {
  args: { phase: "ready" },
};

export const WithError: Story = {
  args: {
    children: "The last forecast is shown.",
    error: { code: "stream-mismatch", message: "The stream stopped early." },
    phase: "error",
  },
};

export const Raised: Story = {
  args: { depth: "z-3" },
};

export const Solid: Story = {
  args: { material: "solid" },
};

export const FourDeep: Story = {
  render: () => (
    <HoloPanel title="Level 1">
      <HoloPanel headingLevel={3} title="Level 2">
        <HoloPanel headingLevel={4} title="Level 3">
          <HoloPanel headingLevel={5} title="Level 4, drawn solid">
            Three panels blur. The fourth draws solid.
          </HoloPanel>
        </HoloPanel>
      </HoloPanel>
    </HoloPanel>
  ),
};
